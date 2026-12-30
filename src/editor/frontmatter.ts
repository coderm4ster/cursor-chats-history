export interface PlanFrontmatter {
    name?: string;
    todos: Array<{ status: string }>;
}

export function parsePlanFrontmatter(text: string): PlanFrontmatter {
    const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!match) {
        return { todos: [] };
    }

    const lines = match[1].split(/\r?\n/);
    let name: string | undefined;
    const todos: Array<{ status: string }> = [];
    let inTodos = false;

    for (const line of lines) {
        if (/^todos:\s*$/.test(line)) {
            inTodos = true;
            continue;
        }
        if (inTodos) {
            if (/^\S/.test(line) && !line.startsWith(' ') && !line.startsWith('\t') && !line.startsWith('-')) {
                inTodos = false;
            } else {
                const statusMatch = line.match(/^\s+status:\s*(.+)\s*$/);
                if (statusMatch) {
                    todos.push({ status: unquote(statusMatch[1]) });
                }
                continue;
            }
        }
        const nameMatch = line.match(/^name:\s*(.+)\s*$/);
        if (nameMatch) {
            name = unquote(nameMatch[1]);
        }
    }

    return { name, todos };
}

export function isPlanCompleted(todos: Array<{ status: string }>): boolean {
    return todos.length > 0 && todos.every(todo => todo.status === 'completed');
}

export function titleFromPlanHeading(text: string): string | undefined {
    const match = text.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?([\s\S]*)$/);
    const body = match ? match[1] : text;
    let inFence = false;

    for (const line of body.split(/\r?\n/)) {
        if (/^```/.test(line.trim())) {
            inFence = !inFence;
            continue;
        }
        if (inFence) {
            continue;
        }
        const heading = line.match(/^#\s+(.+?)\s*$/);
        if (!heading) {
            continue;
        }
        const title = heading[1].trim();
        if (title) {
            return title;
        }
    }

    return undefined;
}

export function titleFromPlanFilename(filename: string): string {
    const base = filename.replace(/\.plan\.md$/i, '').replace(/_[0-9a-f]{8}$/i, '');
    const readable = base.replace(/[_-]+/g, ' ').trim();
    return readable || filename;
}

export function planIdFromFilename(filename: string): string {
    return filename.replace(/\.plan\.md$/i, '');
}

function unquote(value: string): string {
    const trimmed = value.trim();
    if (
        (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
        return trimmed.slice(1, -1);
    }
    return trimmed;
}
