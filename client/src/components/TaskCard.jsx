
import { useState } from 'react'
import { TASK_COLUMNS, TASK_PRIORITIES } from '../utils/constants'
import { formatDate } from '../utils/format'

export default function TaskCard({
  task,
  participants = [],
  onMove,
  onDelete,
  onUpdate,
  busy,
  canEdit = true,
}) {
  const [editing, setEditing] = useState(false)

  const getAssignedToId = (assignedTo) => {
    if (!assignedTo) return ''

    return typeof assignedTo === 'object'
      ? assignedTo._id || assignedTo.id || ''
      : assignedTo
  }

  const [form, setForm] = useState({
    title: task.title || '',
    description: task.description || '',
    priority: task.priority || 'medium',
    dueDate: task.dueDate
      ? new Date(task.dueDate).toISOString().slice(0, 10)
      : '',
    assignedTo: getAssignedToId(task.assignedTo),
  })

  const index = TASK_COLUMNS.findIndex(
    (column) => column.status === task.status,
  )

  const previous = TASK_COLUMNS[index - 1]
  const next = TASK_COLUMNS[index + 1]

  const assignedToId = getAssignedToId(task.assignedTo)

  const assignedPerson =
    (typeof task.assignedTo === 'object' && task.assignedTo?.name
      ? task.assignedTo
      : null) ||
    participants.find(
      (participant) =>
        String(participant._id || participant.id) ===
        String(assignedToId),
    )

  function handleChange(event) {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  async function handleSave(event) {
    event.preventDefault()

    if (!form.title.trim()) {
      return
    }

    try {
      await onUpdate(task, {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        dueDate: form.dueDate
          ? new Date(`${form.dueDate}T12:00:00`).toISOString()
          : null,
        assignedTo: form.assignedTo || null,
      })

      setEditing(false)
    } catch {
      // Keep the editing form open if saving fails.
    }
  }

  function handleCancel() {
    setForm({
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'medium',
      dueDate: task.dueDate
        ? new Date(task.dueDate).toISOString().slice(0, 10)
        : '',
      assignedTo: getAssignedToId(task.assignedTo),
    })

    setEditing(false)
  }

  return (
    <article className="task">
      {editing ? (
        <form className="inline-form" onSubmit={handleSave}>
          <h3>Edit task</h3>

          <div className="field">
            <label>Title</label>
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              required
            />
          </div>

          <div className="field">
            <label>Description</label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
            />
          </div>

          <div className="field">
            <label>Priority</label>
            <select
              name="priority"
              value={form.priority}
              onChange={handleChange}
            >
              {TASK_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Due date</label>
            <input
              type="date"
              name="dueDate"
              value={form.dueDate}
              onChange={handleChange}
            />
          </div>

          <div className="field">
            <label>Assign to</label>
            <select
              name="assignedTo"
              value={form.assignedTo}
              onChange={handleChange}
            >
              <option value="">Unassigned</option>

              {participants.map((participant) => (
                <option
                  key={participant._id || participant.id}
                  value={participant._id || participant.id}
                >
                  {participant.name}
                </option>
              ))}
            </select>
          </div>

          <div className="row">
            <button
              type="submit"
              className="btn btn-small"
              disabled={busy}
            >
              Save changes
            </button>

            <button
              type="button"
              className="btn btn-small btn-secondary"
              onClick={handleCancel}
              disabled={busy}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <h3>{task.title}</h3>

          {task.description && <p>{task.description}</p>}

          <p className="meta">
            <span className={`badge badge-${task.priority}`}>
              {task.priority}
            </span>

            {task.dueDate && (
              <span> Due {formatDate(task.dueDate)}</span>
            )}
          </p>

          <p className="meta">
            <strong>Assigned to:</strong>{' '}
            {assignedPerson?.name || 'Unassigned'}
          </p>

          {canEdit && (
            <div className="row">
              <button
                type="button"
                className="btn btn-small btn-secondary"
                onClick={() => setEditing(true)}
                disabled={busy}
              >
                Edit
              </button>

              {previous && (
                <button
                  type="button"
                  className="btn btn-small btn-secondary"
                  disabled={busy}
                  onClick={() => onMove(task, previous.status)}
                >
                  ← {previous.label}
                </button>
              )}

              {next && (
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={busy}
                  onClick={() => onMove(task, next.status)}
                >
                  {next.label} →
                </button>
              )}

              <button
                type="button"
                className="btn btn-small btn-danger"
                disabled={busy}
                onClick={() => onDelete(task)}
              >
                Delete
              </button>
            </div>
          )}
        </>
      )}
    </article>
  )
}
