import { relations } from "drizzle-orm";
import {
  users,
  projects,
  rabVersions,
  rabItems,
  qcReports,
  schedules,
  scheduleActivities,
  kurvaSPoints,
  templates,
} from "./schema";

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  templates: many(templates),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, { fields: [projects.userId], references: [users.id] }),
  rabVersions: many(rabVersions),
  schedules: many(schedules),
}));

export const rabVersionsRelations = relations(rabVersions, ({ one, many }) => ({
  project: one(projects, { fields: [rabVersions.projectId], references: [projects.id] }),
  items: many(rabItems),
  qcReport: one(qcReports),
  schedules: many(schedules),
}));

export const rabItemsRelations = relations(rabItems, ({ one }) => ({
  rabVersion: one(rabVersions, { fields: [rabItems.rabVersionId], references: [rabVersions.id] }),
}));

export const schedulesRelations = relations(schedules, ({ one, many }) => ({
  project: one(projects, { fields: [schedules.projectId], references: [projects.id] }),
  rabVersion: one(rabVersions, { fields: [schedules.rabVersionId], references: [rabVersions.id] }),
  activities: many(scheduleActivities),
  kurvaSPoints: many(kurvaSPoints),
}));

export const scheduleActivitiesRelations = relations(scheduleActivities, ({ one }) => ({
  schedule: one(schedules, { fields: [scheduleActivities.scheduleId], references: [schedules.id] }),
}));

export const kurvaSPointsRelations = relations(kurvaSPoints, ({ one }) => ({
  schedule: one(schedules, { fields: [kurvaSPoints.scheduleId], references: [schedules.id] }),
}));

export const templatesRelations = relations(templates, ({ one }) => ({
  user: one(users, { fields: [templates.userId], references: [users.id] }),
}));
