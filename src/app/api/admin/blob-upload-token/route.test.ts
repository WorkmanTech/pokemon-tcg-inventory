import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, blobMock } = vi.hoisted(() => ({
  authMock: { isAdmin: vi.fn(async () => true) },
  blobMock: { handleUpload: vi.fn() },
}));

vi.mock("@/lib/auth", () => authMock);
vi.mock("@vercel/blob/client", () => blobMock);

import { POST } from "./route";

function postRequest(body: unknown): Request {
  return new Request("https://example.test/api/admin/blob-upload-token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  authMock.isAdmin.mockResolvedValue(true);
  blobMock.handleUpload.mockReset();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/admin/blob-upload-token", () => {
  it("returns 401 when not admin", async () => {
    authMock.isAdmin.mockResolvedValueOnce(false);
    const res = await POST(postRequest({ type: "blob.generate-client-token" }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
    expect(blobMock.handleUpload).not.toHaveBeenCalled();
  });

  it("delegates to handleUpload and returns its result on success", async () => {
    blobMock.handleUpload.mockResolvedValueOnce({ ok: true });
    const res = await POST(postRequest({ type: "blob.generate-client-token" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(blobMock.handleUpload).toHaveBeenCalledOnce();
  });

  it("enforces image content-types + 5MB cap via onBeforeGenerateToken", async () => {
    blobMock.handleUpload.mockImplementationOnce(async ({ onBeforeGenerateToken }) => {
      const tokenOpts = await onBeforeGenerateToken("any-pathname", "{}", null);
      return { tokenOpts };
    });
    const res = await POST(postRequest({ type: "blob.generate-client-token" }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      tokenOpts: {
        allowedContentTypes: string[];
        maximumSizeInBytes: number;
        addRandomSuffix: boolean;
      };
    };
    expect(body.tokenOpts.allowedContentTypes).toEqual(["image/jpeg", "image/png", "image/webp"]);
    expect(body.tokenOpts.maximumSizeInBytes).toBe(5 * 1024 * 1024);
    expect(body.tokenOpts.addRandomSuffix).toBe(true);
  });

  it("returns 400 with the error message when handleUpload throws", async () => {
    blobMock.handleUpload.mockRejectedValueOnce(new Error("bad token"));
    const res = await POST(postRequest({ type: "blob.generate-client-token" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad token" });
  });
});
