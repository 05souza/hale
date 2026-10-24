/**
 * Utilities for employee photo management: client-side image compression and preset avatars.
 */

export interface PresetAvatar {
  id: string;
  label: string;
  url: string;
}

export const PRESET_STAFF_AVATARS: PresetAvatar[] = [
  {
    id: 'chef-1',
    label: 'Maestro Gelatiere',
    url: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=280&h=280&fit=crop&crop=faces&q=80',
  },
  {
    id: 'chef-2',
    label: 'Gelatiere Produção',
    url: 'https://images.unsplash.com/photo-1583394293214-28ded15ee548?w=280&h=280&fit=crop&crop=faces&q=80',
  },
  {
    id: 'staff-1',
    label: 'Atendimento & Caixa',
    url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=280&h=280&fit=crop&crop=faces&q=80',
  },
  {
    id: 'staff-2',
    label: 'Barista & Balcão',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=280&h=280&fit=crop&crop=faces&q=80',
  },
  {
    id: 'staff-3',
    label: 'Atendente Simpático',
    url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=280&h=280&fit=crop&crop=faces&q=80',
  },
  {
    id: 'staff-4',
    label: 'Gerência Operacional',
    url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=280&h=280&fit=crop&crop=faces&q=80',
  },
  {
    id: 'staff-5',
    label: 'Confeitaria Artesanal',
    url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=280&h=280&fit=crop&crop=faces&q=80',
  },
  {
    id: 'staff-6',
    label: 'Mestre Sênior',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=280&h=280&fit=crop&crop=faces&q=80',
  },
];

export const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=280&h=280&fit=crop&crop=faces&q=80';

/**
 * Resizes and compresses an image file to a lightweight data URL (JPEG ~250px, quality 0.85).
 * This ensures photos take up negligible localStorage space (~20KB) and load instantly.
 */
export const compressAndResizeImage = (
  file: File,
  maxDimension = 280,
  quality = 0.85
): Promise<string> => {
  return new Promise((resolve, reject) => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      reject(new Error('O arquivo selecionado não é uma imagem válida.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erro ao ler arquivo de imagem.'));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Erro ao processar imagem.'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calculate aspect-ratio preserved dimensions
        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Não foi possível obter contexto do canvas.'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
};
