import express, {
  type Express,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { sdk, type AuthenticatedUser } from "./_core/sdk";
import { classroomRepository, type ClassroomRepository } from "./classroomDb";
import {
  assertBrowserPost,
  ClassroomError,
  createInput,
  displayName,
  joinInput,
  noteInput,
  parseInput,
  queryId,
  removeInput,
  requirePerson,
  submitInput,
} from "./classroomPolicy";

export function registerClassroom(
  app: Express,
  dependencies: {
    repository?: ClassroomRepository;
    authenticate?: (req: Request) => Promise<AuthenticatedUser>;
  } = {}
) {
  const repository = dependencies.repository ?? classroomRepository;
  const authenticate =
    dependencies.authenticate ??
    ((req: Request) => sdk.authenticateRequest(req));
  async function actor(req: Request, optional = false) {
    let user: AuthenticatedUser;
    try {
      user = await authenticate(req);
    } catch {
      if (optional) return null;
      throw new ClassroomError(401, "Sign in to use your classroom.");
    }
    // A successfully authenticated scheduled identity is never treated as a guest.
    return requirePerson(user);
  }
  const router = express.Router();
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.use((req, _res, next) => {
    try {
      if (req.method === "POST") assertBrowserPost(req);
      next();
    } catch (error) {
      next(error);
    }
  });
  router.use(express.json({ limit: "128kb" }));
  const route =
    (handler: (req: Request, res: Response) => Promise<void>) =>
    (req: Request, res: Response, next: NextFunction) => {
      void handler(req, res).catch(next);
    };
  router.get(
    "/session",
    route(async (req, res) => {
      const user = await actor(req, true);
      res.json({
        user: user ? { id: user.id, name: displayName(user.name) } : null,
        classes: user ? await repository.listClasses(user.id) : [],
      });
    })
  );
  router.post(
    "/create",
    route(async (req, res) => {
      const user = (await actor(req))!;
      const { name } = parseInput(createInput, req.body);
      res.json({
        success: true,
        class: await repository.create(user.id, name),
      });
    })
  );
  router.post(
    "/join",
    route(async (req, res) => {
      const user = (await actor(req))!;
      const { code } = parseInput(joinInput, req.body);
      res.json({ success: true, class: await repository.join(user.id, code) });
    })
  );
  router.post(
    "/submit",
    route(async (req, res) => {
      const user = (await actor(req))!;
      res.json({
        success: true,
        id: await repository.submit(user.id, parseInput(submitInput, req.body)),
      });
    })
  );
  router.get(
    "/submissions",
    route(async (req, res) => {
      const user = (await actor(req))!;
      res.json({
        submissions: await repository.listSubmissions(
          user.id,
          parseInput(queryId, req.query.classId)
        ),
      });
    })
  );
  router.get(
    "/notes",
    route(async (req, res) => {
      const user = (await actor(req))!;
      res.json({ notes: await repository.listNotes(user.id) });
    })
  );
  router.post(
    "/note",
    route(async (req, res) => {
      const user = (await actor(req))!;
      const input = parseInput(noteInput, req.body);
      await repository.saveNote(user.id, input);
      res.json({ success: true, id: input.id });
    })
  );
  router.post(
    "/remove-note",
    route(async (req, res) => {
      const user = (await actor(req))!;
      const { id } = parseInput(removeInput, req.body);
      await repository.removeNote(user.id, id);
      res.json({ success: true });
    })
  );
  router.get(
    "/gallery",
    route(async (req, res) => {
      const publicGallery = req.query.public === "1";
      if (publicGallery && req.query.classId !== undefined)
        throw new ClassroomError(400, "Choose one gallery.");
      const classId = publicGallery
        ? undefined
        : parseInput(queryId, req.query.classId);
      const user = await actor(req, publicGallery);
      res.json({ notes: await repository.gallery(user?.id ?? null, classId) });
    })
  );
  router.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (error instanceof ClassroomError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      const status = (error as { status?: number })?.status;
      if (status === 400 || status === 413) {
        res
          .status(status)
          .json({
            error: status === 413 ? "Request is too large." : "Invalid JSON.",
          });
        return;
      }
      // Do not serialize DB errors or auth/account details.
      res
        .status(503)
        .json({ error: "Classroom storage is unavailable. Try again later." });
    }
  );
  app.use("/api/classroom", router);
}
