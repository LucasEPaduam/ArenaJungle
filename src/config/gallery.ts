/** Configuração da GALERIA de álbuns. */
export const GALLERY = {
  maxPhotosPerAlbum: 50,
  /** álbuns na página inicial; havendo mais, aparece "Ver todos" */
  homeAlbums: 4,
  /** o banco (migração 0008) aceita até 80 */
  nameMax: 30,
  /** limite do bucket (migração 0008), por arquivo */
  maxFileBytes: 1024 * 1024,
  /** lados maiores, em pixels */
  photoPx: 1600,
  thumbPx: 800,
  /**
   * Alvo do navegador ao gerar os arquivos: os dois vão na mesma chamada, que o Next limita a 1 MB,
   * então a soma precisa ficar abaixo disso.
   */
  photoTargetBytes: 850_000,
  thumbTargetBytes: 140_000,
} as const;

export const CONSENT_TEXT = "As pessoas nas fotos autorizaram a publicação (menores: autorização do responsável)";
