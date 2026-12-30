import * as SQLite from 'expo-sqlite';

export interface Task {
  id?: number;
  title: string;
  score: number;
  completed: boolean;
  createdAt: string;
}

export interface TaskWithId extends Task {
  id: number;
}

export type TaskSort = 'newest' | 'oldest';

class DatabaseService {
  private db: SQLite.SQLiteDatabase | null = null;

  async initDatabase(): Promise<void> {
    try {
      this.db = await SQLite.openDatabaseAsync('dopamax.db');
      
      await this.db.execAsync(`
        CREATE TABLE IF NOT EXISTS tasks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          score INTEGER NOT NULL,
          completed BOOLEAN NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS preferences (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
    } catch (error) {
    }
  }

  async getPreference(key: string): Promise<string | null> {
    if (!this.db) return null;
    const row = await this.db.getFirstAsync<{ value: string }>('SELECT value FROM preferences WHERE key = ?', [key]);
    return row?.value ?? null;
  }

  async setPreference(key: string, value: string): Promise<void> {
    if (!this.db) return;
    await this.db.runAsync('INSERT OR REPLACE INTO preferences (key, value) VALUES (?, ?)', [key, value]);
  }

  async addTask(task: Omit<Task, 'id'>): Promise<TaskWithId> {
    if (!this.db) throw new Error('Database not initialized');
    
    if (!task.title.trim()) throw new Error('Task title is required');
    
    const result = await this.db.runAsync(
      'INSERT INTO tasks (title, score, completed, createdAt) VALUES (?, ?, ?, ?)',
      [task.title, task.score, task.completed ? 1 : 0, task.createdAt]
    );
    
    return {
      id: result.lastInsertRowId,
      title: task.title,
      score: task.score,
      completed: task.completed,
      createdAt: task.createdAt,
    };
  }

  async getTasks(sort: TaskSort = 'newest'): Promise<Task[]> {
    if (!this.db) throw new Error('Database not initialized');
    
    try {
      const direction = sort === 'oldest' ? 'ASC' : 'DESC';
      const result = await this.db.getAllAsync<Task>(
        `SELECT * FROM tasks ORDER BY createdAt ${direction}, id ${direction}`
      );
      
      return result.map(task => ({
        ...task,
        completed: Boolean(task.completed)
      }));
    } catch (error) {
      return [];
    }
  }

  async updateTask(id: number, updates: Partial<Task>): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');
    if (updates.title !== undefined && !updates.title.trim()) throw new Error('Task title is required');
    
    const setClause = Object.keys(updates)
      .filter(key => key !== 'id')
      .map(key => `${key} = ?`)
      .join(', ');
    
    const values = Object.entries(updates)
      .filter(([key]) => key !== 'id')
      .map(([_, value]) => value);
    
    await this.db.runAsync(
      `UPDATE tasks SET ${setClause} WHERE id = ?`,
      [...values, id]
    );
  }

  async deleteTask(id: number): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');
    
    await this.db.runAsync('DELETE FROM tasks WHERE id = ?', [id]);
  }

  async getCompletedTasksCount(): Promise<number> {
    if (!this.db) throw new Error('Database not initialized');
    
    const result = await this.db.getFirstAsync<{count: number}>(
      'SELECT COUNT(*) as count FROM tasks WHERE completed = 1'
    );
    
    return result?.count || 0;
  }

  async getTotalDopamine(): Promise<number> {
    if (!this.db) throw new Error('Database not initialized');
    
    const result = await this.db.getFirstAsync<{total: number}>(
      'SELECT SUM(score) as total FROM tasks WHERE completed = 1'
    );
    
    return result?.total || 0;
  }
}

export const databaseService = new DatabaseService(); 