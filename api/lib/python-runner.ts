/**
 * Python Subprocess Runner
 * 
 * Executes Python skill scripts via subprocess, passing JSON via stdin
 * and receiving JSON via stdout. Handles timeout, error capture, and
 * stderr logging.
 */
import { spawn } from "child_process";
import { TRPCError } from "@trpc/server";

const PYTHON_BIN = process.env.PYTHON_BIN || "python3";
const SKILLS_BASE = "/app/.user/skills";

interface RunPythonOptions {
  script: string;
  input: Record<string, unknown>;
  timeout?: number;
  cwd?: string;
}

/**
 * Run a Python script with JSON input/output.
 * 
 * The Python script MUST:
 *   1. Read JSON from stdin
 *   2. Process the input
 *   3. Print JSON result to stdout
 *   4. Print errors to stderr (non-JSON for human-readable, JSON for structured)
 */
export function runPython({ script, input, timeout = 60000, cwd }: RunPythonOptions): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const child = spawn(PYTHON_BIN, [script], {
      cwd: cwd || process.cwd(),
      env: {
        ...process.env,
        PYTHONPATH: `${SKILLS_BASE}/rab-calculator/scripts:${SKILLS_BASE}/pricelist/scripts:${SKILLS_BASE}/ahsp-labor-coefficients/scripts:${SKILLS_BASE}/hso-scheduler/scripts:${SKILLS_BASE}/rab-qc-validator/scripts`,
      },
    });

    let stdout = "";
    let stderr = "";
    const timeoutId = setTimeout(() => {
      child.kill("SIGTERM");
      reject(
        new TRPCError({
          code: "TIMEOUT",
          message: `Python script timed out after ${timeout}ms: ${script}`,
        })
      );
    }, timeout);

    child.stdin.write(JSON.stringify(input));
    child.stdin.end();

    child.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    child.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    child.on("close", (code) => {
      clearTimeout(timeoutId);

      if (code !== 0) {
        console.error(`[Python Error] Script: ${script}`);
        console.error(`[Python Error] Exit code: ${code}`);
        console.error(`[Python Error] Stderr: ${stderr}`);
        reject(
          new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: `Python script failed (exit ${code}): ${stderr.slice(0, 500)}`,
          })
        );
        return;
      }

      if (stderr) {
        console.warn(`[Python Warning] Script: ${script}`);
        console.warn(`[Python Warning] Stderr: ${stderr.slice(0, 1000)}`);
      }

      // Parse JSON output from stdout
      // Handle case where there might be debug output before JSON
      const lines = stdout.trim().split("\n");
      let result: unknown = null;
      for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i].trim();
        if (line.startsWith("{")) {
          try {
            result = JSON.parse(line);
            break;
          } catch {
            // not valid JSON, try next line
          }
        }
      }

      if (result === null) {
        // Try parsing entire stdout as JSON
        try {
          result = JSON.parse(stdout.trim());
        } catch {
          reject(
            new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: `Python script produced invalid JSON output. Stdout: ${stdout.slice(0, 500)}`,
            })
          );
          return;
        }
      }

      resolve(result);
    });

    child.on("error", (err) => {
      clearTimeout(timeoutId);
      reject(
        new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to spawn Python: ${err.message}`,
        })
      );
    });
  });
}

/**
 * Convenience wrapper for RAB calculation.
 */
export async function runRabCalculator(input: Record<string, unknown>): Promise<unknown> {
  return runPython({
    script: `${process.cwd()}/api/python/wrapper_rab.py`,
    input,
    timeout: 120000, // 2 minutes for RAB calculation
  });
}

/**
 * Convenience wrapper for CPM/PERT scheduling.
 */
export async function runScheduleBuilder(input: Record<string, unknown>): Promise<unknown> {
  return runPython({
    script: `${process.cwd()}/api/python/wrapper_schedule.py`,
    input,
    timeout: 60000,
  });
}

/**
 * Convenience wrapper for QC validation.
 */
export async function runQcValidator(input: Record<string, unknown>): Promise<unknown> {
  return runPython({
    script: `${process.cwd()}/api/python/wrapper_qc.py`,
    input,
    timeout: 30000,
  });
}
