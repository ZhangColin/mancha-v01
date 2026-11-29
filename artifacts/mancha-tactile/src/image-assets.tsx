import { useState, type CSSProperties, type ImgHTMLAttributes, type ReactEventHandler } from 'react';
import {
  DIRECTOR_CANDIDATES,
  SEQUENCE_TILES,
  assetUrl,
  type MissionRound,
  type MissionShot,
} from './mainline-content';
import { recordImageLoad } from './image-performance';
import type { DifferenceRoundDefinition } from './difference-content';

const RESPONSIVE_IMAGE_WIDTHS = [320, 640, 960] as const;
export type ResponsiveImageFormat = 'avif' | 'webp';

function imageStem(assetName: string) {
  return assetName.replace(/\.[^/.]+$/, '');
}

export function responsiveAssetName(
  assetName: string,
  format: ResponsiveImageFormat,
  width: number,
) {
  return `responsive/${imageStem(assetName)}-${width}.${format}`;
}

export function responsiveAssetUrl(
  assetName: string,
  format: ResponsiveImageFormat,
  width: number,
) {
  return assetUrl(responsiveAssetName(assetName, format, width));
}

export function responsiveImageSrcSet(assetName: string, format: ResponsiveImageFormat) {
  return RESPONSIVE_IMAGE_WIDTHS
    .map((width) => `${responsiveAssetUrl(assetName, format, width)} ${width}w`)
    .join(', ');
}

export function cropPictureStyle(position = '0% 0%'): CSSProperties {
  const [x, y] = position.split(' ');
  return {
    width: '200%',
    left: x === '100%' ? 'auto' : 0,
    right: x === '100%' ? 0 : 'auto',
    top: y === '100%' ? 'auto' : 0,
    bottom: y === '100%' ? 0 : 'auto',
  };
}

type ResponsiveImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src' | 'srcSet' | 'onError'
> & {
  assetName: string;
  pictureClassName?: string;
  pictureStyle?: CSSProperties;
  metricKind?: string;
  onImageError?: ReactEventHandler<HTMLImageElement>;
};

export function ResponsiveImage({
  assetName,
  pictureClassName,
  pictureStyle,
  metricKind = 'image',
  onLoad,
  onImageError,
  ...imageProps
}: ResponsiveImageProps) {
  const [fallbackApplied, setFallbackApplied] = useState(false);
  const fallbackSource = assetUrl(assetName);

  const handleLoad: ReactEventHandler<HTMLImageElement> = (event) => {
    const image = event.currentTarget;
    recordImageLoad(assetName, image.currentSrc || fallbackSource, metricKind, image.complete);
    onLoad?.(event);
  };

  const handleError: ReactEventHandler<HTMLImageElement> = (event) => {
    if (!fallbackApplied) {
      setFallbackApplied(true);
      event.currentTarget.src = fallbackSource;
      event.currentTarget.removeAttribute('srcset');
    }
    onImageError?.(event);
  };

  return (
    <picture className={pictureClassName} style={pictureStyle}>
      {!fallbackApplied && (
        <>
          <source
            type="image/avif"
            srcSet={responsiveImageSrcSet(assetName, 'avif')}
            sizes={imageProps.sizes}
          />
          <source
            type="image/webp"
            srcSet={responsiveImageSrcSet(assetName, 'webp')}
            sizes={imageProps.sizes}
          />
        </>
      )}
      <img
        {...imageProps}
        src={fallbackSource}
        decoding={imageProps.decoding ?? 'async'}
        onLoad={handleLoad}
        onError={handleError}
        data-image-asset={assetName}
      />
    </picture>
  );
}

const preloadCache = new Map<string, Promise<void>>();

function preloadSource(assetName: string) {
  if (typeof window === 'undefined') return Promise.resolve();
  const image = new Image();
  image.decoding = 'async';
  image.fetchPriority = 'low';
  return new Promise<void>((resolve) => {
    image.onload = () => {
      recordImageLoad(assetName, image.currentSrc || image.src, 'next-round-prefetch', image.complete);
      resolve();
    };
    image.onerror = () => {
      image.src = assetUrl(assetName);
      image.onload = () => {
        recordImageLoad(assetName, image.currentSrc || image.src, 'next-round-prefetch-fallback', image.complete);
        resolve();
      };
      image.onerror = () => resolve();
    };
    image.src = responsiveAssetUrl(assetName, 'webp', 640);
  });
}

export function preloadImage(assetName: string) {
  const cached = preloadCache.get(assetName);
  if (cached) return cached;
  const next = preloadSource(assetName);
  preloadCache.set(assetName, next);
  return next;
}

export function preloadImages(assetNames: string[]) {
  return Promise.all([...new Set(assetNames)].map((assetName) => preloadImage(assetName)));
}

export function imageAssetsForRound(
  level: MissionShot | null,
  round: MissionRound | undefined,
  difference: DifferenceRoundDefinition | undefined,
) {
  const assets = new Set<string>();
  if (level?.hookImage) assets.add(level.hookImage);
  if (!round) return [...assets];

  if (round.mode === 'controlled_difference') {
    assets.add(difference?.referenceImage ?? difference?.image ?? level?.hookImage ?? 'sh001-first-v03.png');
    assets.add(difference?.image ?? level?.hookImage ?? 'sh001-first-v03.png');
  } else if (round.mode === 'director_choice') {
    (level?.directorCandidates ?? DIRECTOR_CANDIDATES).forEach((candidate) => assets.add(candidate.image));
  } else {
    assets.add(level?.sequenceImage ?? 'sh005-action-v03.png');
  }

  return [...assets];
}