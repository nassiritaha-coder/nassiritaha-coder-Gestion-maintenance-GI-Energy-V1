
export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: any;
  stack?: string;
}

class LoggingService {
  private logs: LogEntry[] = [];
  private readonly MAX_LOGS = 100;

  log(level: LogLevel, message: string, context?: any) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context,
      stack: level === 'error' ? new Error().stack : undefined
    };

    this.logs.push(entry);
    if (this.logs.length > this.MAX_LOGS) {
      this.logs.shift();
    }

    // Console output with styling
    const styles = {
      info: 'color: #3b82f6; font-weight: bold;',
      warn: 'color: #f59e0b; font-weight: bold;',
      error: 'color: #ef4444; font-weight: bold;',
      debug: 'color: #6b7280; font-weight: italic;'
    };

    console.log(
      `%c[GI-MAINT][${entry.level.toUpperCase()}] %c${message}`,
      styles[level],
      'color: inherit;',
      context || ''
    );

    // In a production app, we would send this to Sentry or a custom endpoint here.
  }

  info(message: string, context?: any) { this.log('info', message, context); }
  warn(message: string, context?: any) { this.log('warn', message, context); }
  error(message: string, context?: any) { this.log('error', message, context); }
  debug(message: string, context?: any) { this.log('debug', message, context); }

  getRecentLogs() {
    return [...this.logs];
  }

  clearLogs() {
    this.logs = [];
  }
}

export const logger = new LoggingService();
