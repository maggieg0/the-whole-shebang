import type { TaskArea } from "@prisma/client";

// Which areas' to-dos can be broken into subtasks. Add an area here to turn it on there.
export const SUBTASK_AREAS: TaskArea[] = ["WORK"];
export const hasSubtasks = (area: TaskArea) => SUBTASK_AREAS.includes(area);
