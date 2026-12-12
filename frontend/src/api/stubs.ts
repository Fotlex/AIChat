export const ENABLE_MISSING_ENDPOINT_STUBS = true;

export function isNotImplementedHttpError(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status;
  return status === 404 || status === 405 || status === 501;
}

export async function runWithStub<T>(
  requestFn: () => Promise<T>,
  stubFn: () => T | Promise<T>,
): Promise<T> {
  try {
    return await requestFn();
  } catch (err) {
    if (ENABLE_MISSING_ENDPOINT_STUBS && isNotImplementedHttpError(err)) {
      return await stubFn();
    }
    throw err;
  }
}
