import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GALLERY } from "../config/gallery";
import { albumProblem, canAddPhoto, coverOf, fileProblem, fitSize, imageType, newestFirst, photoCount, publishProblem, stepIndex } from "./gallery";
import * as service from "./galleryService";
import { memoryRepo as repo } from "./repo/memory";
import type { Album, Photo } from "./types";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const WEBP = new Uint8Array([...new TextEncoder().encode("RIFF0000WEBPVP8 ")]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
const ADMIN = "admin@demo";

const album = (id: string, date: string, createdAt = ""): Album => ({ id, name: id, date, published: true, coverId: null, createdAt });
const photo = (id: string): Photo => ({ id, albumId: "a", url: "", thumbUrl: "", createdAt: "" });

describe("regras da galeria", () => {
  it("álbum pede nome e data válida", () => {
    expect(albumProblem("Aulão", "2027-01-09")).toBeNull();
    expect(albumProblem("  ", "2027-01-09")).not.toBeNull();
    expect(albumProblem("x".repeat(GALLERY.nameMax + 1), "2027-01-09")).not.toBeNull();
    expect(albumProblem("Aulão", "2027-02-30")).not.toBeNull();
  });

  it("nome com até 30 caracteres; só espaços ou data inválida não passam", () => {
    expect(albumProblem("x".repeat(30), "2027-01-09")).toBeNull();
    expect(albumProblem("x".repeat(31), "2027-01-09")).not.toBeNull();
    expect(albumProblem("     ", "2027-01-09")).not.toBeNull();
    expect(albumProblem("Aulão", "09/01/2027")).not.toBeNull();
  });

  it("editar valida como na criação, atualiza e audita só o id", async () => {
    delete (globalThis as { __arenaDb?: unknown }).__arenaDb;
    const [first] = await repo.listAlbums();
    expect((await service.editAlbum(first.id, "x".repeat(31), "2027-01-09", ADMIN)).ok).toBe(false);
    expect((await service.editAlbum("nada", "Novo nome", "2027-01-09", ADMIN)).ok).toBe(false);
    expect((await service.editAlbum(first.id, "  Novo nome  ", "2020-01-09", ADMIN)).ok).toBe(true);
    const albums = await repo.listAlbums();
    expect(albums.at(-1)).toMatchObject({ id: first.id, name: "Novo nome", date: "2020-01-09", published: first.published });
    expect((await repo.listAudit()).find((a) => a.action === "album.editado")?.detail).toBe(first.id);
  });

  it("só JPEG e WebP, pelo conteúdo, até 1 MB", () => {
    expect([imageType(JPEG), imageType(WEBP), imageType(PNG)]).toEqual(["image/jpeg", "image/webp", null]);
    expect(fileProblem(JPEG)).toBeNull();
    expect(fileProblem(PNG)).not.toBeNull();
    const big = new Uint8Array(GALLERY.maxFileBytes + 1);
    big.set(JPEG);
    expect(fileProblem(big)).not.toBeNull();
  });

  it("limite de fotos, autorização para publicar e capa padrão", () => {
    expect([canAddPhoto(49), canAddPhoto(50)]).toEqual([true, false]);
    expect(publishProblem(false, 3)).not.toBeNull();
    expect(publishProblem(true, 0)).not.toBeNull();
    expect(publishProblem(true, 1)).toBeNull();
    const list = [photo("p1"), photo("p2")];
    expect(coverOf({ coverId: null }, list)?.id).toBe("p1");
    expect(coverOf({ coverId: "p2" }, list)?.id).toBe("p2");
    expect(coverOf({ coverId: "excluída" }, list)?.id).toBe("p1");
    expect(coverOf({ coverId: null }, [])).toBeNull();
  });

  it("ordem, contagem, redução sem ampliar e volta nas pontas", () => {
    expect(newestFirst([album("a", "2027-01-01", "1"), album("b", "2027-03-01"), album("c", "2027-01-01", "2")]).map((a) => a.id)).toEqual(["b", "c", "a"]);
    expect([photoCount(1), photoCount(12)]).toEqual(["1 foto", "12 fotos"]);
    expect(fitSize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitSize(3000, 4000, 500)).toEqual({ width: 375, height: 500 });
    expect(fitSize(300, 200, 500)).toEqual({ width: 300, height: 200 });
    expect([stepIndex(0, -1, 3), stepIndex(2, 1, 3), stepIndex(0, 1, 3)]).toEqual([2, 0, 1]);
  });
});

describe("galeria no modo demonstração", () => {
  beforeEach(() => {
    delete (globalThis as { __arenaDb?: unknown }).__arenaDb;
  });

  it("começa com 5 publicados e 1 rascunho, que não aparece no site", async () => {
    const all = await repo.listAlbums();
    const draft = all.find((a) => !a.published)!;
    const shown = await service.publicAlbums();
    expect([all.length, shown.length]).toEqual([6, 5]);
    expect(shown.map((c) => c.album.id)).not.toContain(draft.id);
    expect(await service.publicAlbum(draft.id)).toBeNull();
    expect(await service.publicAlbum("não-existe")).toBeNull();
    expect(shown.length).toBeGreaterThan(GALLERY.homeAlbums); // o "Ver todos" aparece
  });

  it("publica só com a autorização; ocultar tira do site", async () => {
    const draft = (await repo.listAlbums()).find((a) => !a.published)!;
    expect((await service.publishAlbum(draft.id, false, ADMIN)).ok).toBe(false);
    expect(await service.publicAlbum(draft.id)).toBeNull();
    expect((await service.publishAlbum(draft.id, true, ADMIN)).ok).toBe(true);
    expect((await service.publicAlbum(draft.id))?.photos).toHaveLength(3);
    await service.hideAlbum(draft.id, ADMIN);
    expect(await service.publicAlbum(draft.id)).toBeNull();
  });

  it("recusa a 51ª foto e arquivo que não é imagem; auditoria só com ids", async () => {
    const { id } = await service.createAlbum("Lotado", "2027-01-09", ADMIN);
    expect((await service.addPhoto(id!, PNG, JPEG, ADMIN)).ok).toBe(false);
    for (let i = 0; i < GALLERY.maxPhotosPerAlbum; i++) expect((await service.addPhoto(id!, JPEG, WEBP, ADMIN)).ok).toBe(true);
    expect((await service.addPhoto(id!, JPEG, JPEG, ADMIN)).ok).toBe(false);
    expect(await repo.listPhotos([id!])).toHaveLength(GALLERY.maxPhotosPerAlbum);
    const log = (await repo.listAudit(100)).filter((a) => a.action.startsWith("foto.") || a.action.startsWith("album."));
    expect(log.length).toBeGreaterThan(0);
    for (const entry of log) expect(entry.detail).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("troca a capa; excluir foto e álbum remove tudo", async () => {
    const target = (await repo.listAlbums({ publishedOnly: true }))[0];
    const [first, second] = await repo.listPhotos([target.id]);
    await service.setCover(target.id, second.id, ADMIN);
    expect((await service.publicAlbums())[0].cover?.id).toBe(second.id);
    await service.removePhoto(target.id, second.id, ADMIN);
    expect((await service.publicAlbums())[0].cover?.id).toBe(first.id);
    await service.removeAlbum(target.id, ADMIN);
    expect(await repo.listPhotos([target.id])).toEqual([]);
    expect(await service.publicAlbum(target.id)).toBeNull();
  });
});
