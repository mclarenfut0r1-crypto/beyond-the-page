import { randomBytes } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import {
  classroomClasses as classes,
  classroomMembers as members,
  classroomNotes as notes,
  classroomSubmissions as submissions,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";
import {
  ClassroomError,
  displayName,
  type NotebookEntry,
  type SubmissionInput,
} from "./classroomPolicy";

async function database() {
  const db = await getDb();
  if (!db) throw new ClassroomError(503, "Classroom storage is unavailable.");
  return db;
}
export function membershipScope(classId: number, userId: number) {
  return and(eq(members.classId, classId), eq(members.userId, userId));
}
export function ownerNoteScope(ownerId: number, id?: string) {
  return and(
    eq(notes.ownerId, ownerId),
    id === undefined ? undefined : eq(notes.id, id)
  );
}
export function submissionScope(
  classId: number,
  userId: number,
  role: "teacher" | "student"
) {
  return and(
    eq(submissions.classId, classId),
    role === "student" ? eq(submissions.studentId, userId) : undefined
  );
}
export function galleryScope(classId?: number) {
  return classId === undefined
    ? eq(notes.visibility, "public")
    : and(eq(notes.visibility, "class"), eq(notes.classId, classId));
}
export const galleryFields = {
  id: notes.id,
  authorId: notes.ownerId,
  authorName: users.name,
  text: notes.text,
  location: notes.location,
};

export const classroomRepository = {
  async membership(classId: number, userId: number) {
    const db = await database();
    const [member] = await db
      .select({ role: members.role, creatorId: classes.creatorId })
      .from(members)
      .innerJoin(classes, eq(classes.id, members.classId))
      .where(membershipScope(classId, userId))
      .limit(1);
    if (!member || (member.role === "teacher" && member.creatorId !== userId))
      throw new ClassroomError(403, "You are not a member of this classroom.");
    return member.role;
  },
  async listClasses(userId: number) {
    const db = await database();
    const rows = await db
      .select({
        id: classes.id,
        name: classes.name,
        role: members.role,
        code: classes.code,
        creatorId: classes.creatorId,
      })
      .from(members)
      .innerJoin(classes, eq(members.classId, classes.id))
      .where(eq(members.userId, userId));
    return rows
      .filter(r => r.role !== "teacher" || r.creatorId === userId)
      .map(r => ({
        id: r.id,
        name: r.name,
        role: r.role,
        ...(r.role === "teacher" ? { code: r.code } : {}),
      }));
  },
  async create(userId: number, name: string) {
    const db = await database();
    const code = randomBytes(16).toString("hex");
    return db.transaction(async tx => {
      const [created] = await tx
        .insert(classes)
        .values({ name, creatorId: userId, code })
        .$returningId();
      await tx
        .insert(members)
        .values({ classId: created.id, userId, role: "teacher" });
      return { id: created.id, name, role: "teacher" as const, code };
    });
  },
  async join(userId: number, code: string) {
    const db = await database();
    const [room] = await db
      .select({
        id: classes.id,
        name: classes.name,
        creatorId: classes.creatorId,
      })
      .from(classes)
      .where(eq(classes.code, code))
      .limit(1);
    if (!room) throw new ClassroomError(404, "Classroom code not found.");
    // Rejoining never upgrades a student or overwrites the creator's teacher role.
    await db
      .insert(members)
      .values({
        classId: room.id,
        userId,
        role: room.creatorId === userId ? "teacher" : "student",
      })
      .onDuplicateKeyUpdate({ set: { userId } });
    const role = await this.membership(room.id, userId);
    return {
      id: room.id,
      name: room.name,
      role,
      ...(role === "teacher" ? { code } : {}),
    };
  },
  async submit(userId: number, input: SubmissionInput) {
    const role = await this.membership(input.classId, userId);
    if (role !== "student")
      throw new ClassroomError(403, "Only students can submit practice.");
    const db = await database();
    await db
      .insert(submissions)
      .values({ ...input, studentId: userId })
      .onDuplicateKeyUpdate({
        set: {
          mode: input.mode,
          question: input.question,
          response: input.response,
          updatedAt: new Date(),
        },
      });
    const [row] = await db
      .select({ id: submissions.id })
      .from(submissions)
      .where(
        and(
          eq(submissions.classId, input.classId),
          eq(submissions.studentId, userId),
          eq(submissions.taskKey, input.taskKey),
          eq(submissions.practiceDate, input.practiceDate)
        )
      )
      .limit(1);
    return row.id;
  },
  async listSubmissions(userId: number, classId: number) {
    const role = await this.membership(classId, userId);
    const db = await database();
    const rows = await db
      .select({
        id: submissions.id,
        studentId: submissions.studentId,
        studentName: users.name,
        mode: submissions.mode,
        taskKey: submissions.taskKey,
        question: submissions.question,
        response: submissions.response,
        practiceDate: submissions.practiceDate,
        updatedAt: submissions.updatedAt,
      })
      .from(submissions)
      .innerJoin(users, eq(users.id, submissions.studentId))
      .where(submissionScope(classId, userId, role))
      .orderBy(desc(submissions.updatedAt));
    return rows.map(r => ({
      ...r,
      studentName: displayName(r.studentName),
      updatedAt: r.updatedAt.toISOString(),
    }));
  },
  async listNotes(userId: number): Promise<NotebookEntry[]> {
    const db = await database();
    const rows = await db
      .select({
        id: notes.id,
        sourceKey: notes.sourceKey,
        quote: notes.quote,
        text: notes.text,
        themes: notes.themes,
        at: notes.at,
        location: notes.location,
        visibility: notes.visibility,
        classId: notes.classId,
      })
      .from(notes)
      .where(ownerNoteScope(userId));
    return rows.map(r => ({
      ...r,
      ...(r.at === null ? { at: undefined } : { at: r.at }),
    }));
  },
  async saveNote(userId: number, input: NotebookEntry) {
    if (input.visibility === "class")
      await this.membership(input.classId!, userId);
    const db = await database();
    const values = {
      ...input,
      at: input.at ?? null,
      classId: input.visibility === "class" ? input.classId! : null,
    };
    await db
      .insert(notes)
      .values({ ...values, ownerId: userId })
      .onDuplicateKeyUpdate({ set: { ...values, updatedAt: new Date() } });
  },
  async gallery(userId: number | null, classId?: number) {
    if (classId !== undefined) {
      if (userId === null)
        throw new ClassroomError(401, "Sign in to use your classroom.");
      await this.membership(classId, userId);
    }
    const db = await database();
    const query = db
      .select(galleryFields)
      .from(notes)
      .innerJoin(users, eq(notes.ownerId, users.id));
    const rows =
      classId === undefined
        ? await query.where(galleryScope()).orderBy(desc(notes.updatedAt))
        : await query
            .innerJoin(
              members,
              and(
                eq(members.classId, notes.classId),
                eq(members.userId, notes.ownerId)
              )
            )
            .where(galleryScope(classId))
            .orderBy(desc(notes.updatedAt));
    return rows.map(r => ({ ...r, authorName: displayName(r.authorName) }));
  },
  async removeNote(userId: number, id: string) {
    const db = await database();
    await db.delete(notes).where(ownerNoteScope(userId, id));
  },
};
export type ClassroomRepository = typeof classroomRepository;
