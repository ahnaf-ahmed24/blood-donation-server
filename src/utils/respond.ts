import { Response } from "express";

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: Record<string, unknown>;
}

/** Single place where every successful JSON body is shaped. */
export function ok<T>(
  res: Response,
  data: T,
  message = "Success",
  meta?: Record<string, unknown>,
  status = 200
): Response {
  const body: ApiResponse<T> = { success: true, message };
  if (data !== undefined) body.data = data;
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

export function fail(
  res: Response,
  status: number,
  message: string,
  errors?: unknown
): Response {
  const body: ApiResponse = { success: false, message };
  if (errors) body.data = errors;
  return res.status(status).json(body);
}

export default ok;
