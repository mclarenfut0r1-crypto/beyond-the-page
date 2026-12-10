import {
  bigint,
  date,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  foreignKey,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const classroomClasses = mysqlTable("classroomClasses", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  creatorId: int("creatorId")
    .notNull()
    .references(() => users.id),
  code: varchar("code", { length: 32 }).notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export const classroomMembers = mysqlTable(
  "classroomMembers",
  {
    classId: int("classId")
      .notNull()
      .references(() => classroomClasses.id),
    userId: int("userId")
      .notNull()
      .references(() => users.id),
    role: mysqlEnum("role", ["teacher", "student"]).notNull(),
  },
  t => [primaryKey({ columns: [t.classId, t.userId] })]
);
export const classroomSubmissions = mysqlTable(
  "classroomSubmissions",
  {
    id: int("id").autoincrement().primaryKey(),
    classId: int("classId").notNull(),
    studentId: int("studentId").notNull(),
    mode: mysqlEnum("mode", [
      "daily",
      "short",
      "understanding",
      "exam",
    ]).notNull(),
    taskKey: varchar("taskKey", { length: 160 }).notNull(),
    question: text("question").notNull(),
    response: text("response").notNull(),
    practiceDate: date("practiceDate", { mode: "string" }).notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [
    uniqueIndex("classroom_submission_logical_key").on(
      t.classId,
      t.studentId,
      t.taskKey,
      t.practiceDate
    ),
    foreignKey({
      columns: [t.classId, t.studentId],
      foreignColumns: [classroomMembers.classId, classroomMembers.userId],
      name: "classroom_submission_membership_fk",
    }),
  ]
);
export const classroomNotes = mysqlTable(
  "classroomNotes",
  {
    ownerId: int("ownerId")
      .notNull()
      .references(() => users.id),
    id: varchar("id", { length: 100 }).notNull(),
    sourceKey: varchar("sourceKey", { length: 200 }).notNull(),
    quote: text("quote").notNull(),
    text: text("text").notNull(),
    themes: json("themes").$type<string[]>().notNull(),
    at: bigint("at", { mode: "number" }),
    location: varchar("location", { length: 300 }).notNull(),
    visibility: mysqlEnum("visibility", ["private", "class", "public"])
      .notNull()
      .default("private"),
    classId: int("classId").references(() => classroomClasses.id),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [primaryKey({ columns: [t.ownerId, t.id] })]
);
