import type { Task } from '@/types/api'

/**
 * 计算拖拽落点应写入的 order 值。
 *
 * order 是 REAL，通过取相邻两项的中点插入，可以避免重排整列。
 * `column` 必须是目标列中已排除被拖动任务、并按 order 升序排好的列表。
 *
 * 边界：
 *  - 空列 → 1
 *  - 插到最前 → 第一项 order - 1
 *  - 插到最后 → 最后一项 order + 1
 */
export function computeDropOrder(column: Task[], targetIndex: number): number {
  const clampedIndex = Math.max(0, Math.min(targetIndex, column.length))

  const before = clampedIndex > 0 ? column[clampedIndex - 1] : undefined
  const after = clampedIndex < column.length ? column[clampedIndex] : undefined

  if (!before && !after) return 1
  if (!before) return after!.order - 1
  if (!after) return before.order + 1
  return (before.order + after.order) / 2
}

/** 目标列中排除某个任务后的有序列表 */
export function columnWithout(tasks: Task[], status: string, excludeTaskId?: string): Task[] {
  return tasks
    .filter((task) => task.status === status && task.id !== excludeTaskId)
    .sort((a, b) => a.order - b.order)
}
