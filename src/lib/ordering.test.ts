import { describe, it, expect } from 'vitest'
import { columnWithout, computeDropOrder } from './ordering'
import type { Task } from '@/types/api'

function makeTask(id: string, status: string, order: number): Task {
  return {
    id,
    assignmentId: 'a1',
    title: id,
    description: null,
    status: status as Task['status'],
    assigneeId: null,
    dueAt: null,
    order,
    createdBy: null,
    createdAt: 0,
    updatedAt: 0,
    assignee: null,
  }
}

describe('computeDropOrder', () => {
  it('returns 1 for an empty column', () => {
    expect(computeDropOrder([], 0)).toBe(1)
  })

  it('inserts before the first item', () => {
    const column = [makeTask('a', 'todo', 5), makeTask('b', 'todo', 6)]
    expect(computeDropOrder(column, 0)).toBe(4)
  })

  it('inserts after the last item', () => {
    const column = [makeTask('a', 'todo', 5), makeTask('b', 'todo', 6)]
    expect(computeDropOrder(column, 2)).toBe(7)
  })

  it('inserts between two items using the midpoint', () => {
    const column = [makeTask('a', 'todo', 1), makeTask('b', 'todo', 2)]
    expect(computeDropOrder(column, 1)).toBe(1.5)
  })

  it('handles wide gaps between neighbours', () => {
    const column = [makeTask('a', 'todo', 100), makeTask('b', 'todo', 400)]
    expect(computeDropOrder(column, 1)).toBe(250)
  })

  it('supports repeated midpoint inserts without colliding', () => {
    // 连续往同一位置插入时必须一直产出不同的 order
    let column = [makeTask('a', 'todo', 1), makeTask('b', 'todo', 2)]
    const orders = new Set<number>()

    for (let i = 0; i < 20; i++) {
      const order = computeDropOrder(column, 1)
      expect(orders.has(order)).toBe(false)
      orders.add(order)
      column = [...column, makeTask(`x${i}`, 'todo', order)].sort((a, b) => a.order - b.order)
    }

    expect(orders.size).toBe(20)
  })

  it('clamps an out-of-range target index to the end', () => {
    const column = [makeTask('a', 'todo', 1)]
    expect(computeDropOrder(column, 99)).toBe(2)
  })

  it('clamps a negative target index to the start', () => {
    const column = [makeTask('a', 'todo', 1)]
    expect(computeDropOrder(column, -5)).toBe(0)
  })

  it('handles negative existing orders', () => {
    const column = [makeTask('a', 'todo', -3), makeTask('b', 'todo', -2)]
    expect(computeDropOrder(column, 0)).toBe(-4)
    expect(computeDropOrder(column, 1)).toBe(-2.5)
    expect(computeDropOrder(column, 2)).toBe(-1)
  })
})

describe('columnWithout', () => {
  const tasks = [
    makeTask('a', 'todo', 3),
    makeTask('b', 'todo', 1),
    makeTask('c', 'done', 2),
    makeTask('d', 'todo', 2),
  ]

  it('filters to the requested status and sorts by order', () => {
    expect(columnWithout(tasks, 'todo').map((t) => t.id)).toEqual(['b', 'd', 'a'])
  })

  it('excludes the dragged task', () => {
    expect(columnWithout(tasks, 'todo', 'd').map((t) => t.id)).toEqual(['b', 'a'])
  })

  it('returns an empty array for a status with no tasks', () => {
    expect(columnWithout(tasks, 'review')).toEqual([])
  })

  it('does not mutate the input array', () => {
    const snapshot = tasks.map((t) => t.id)
    columnWithout(tasks, 'todo')
    expect(tasks.map((t) => t.id)).toEqual(snapshot)
  })
})
