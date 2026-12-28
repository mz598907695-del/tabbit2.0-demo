/// <reference lib="es2022.intl" />
'use client';

import { useLayoutEffect, useRef } from 'react';

import { MagazinePattern } from './MagazinePattern';
import styles from './MagazineSkillCover.module.css';

function hashCoverSeed(value: string): number {
  let hash = 0x811c9dc5;

  for (const character of value) {
    hash ^= character.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193);
  }

  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;

  return hash >>> 0;
}

const logoMask = "url('/personalized-home-2-0/asset/icons/tabbit-solid.svg')";
const han = /\p{Script=Han}/u;
const words = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('zh', { granularity: 'word' })
  : null;

function titleWords(text: string) {
  if (!words || !han.test(text)) return text;
  // 保持短词完整，具体换行位置由浏览器按实际可用宽度决定。
  const tokens = Array.from(words.segment(text), part => part.segment);
  const parts = [];
  for (let i = 0; i < tokens.length; i++) {
    let word = tokens[i];
    const next = tokens[i + 1];
    if (word.length === 1 && han.test(word) && next?.length === 1 && han.test(next)) {
      word += next;
      i++;
    }
    parts.push(han.test(word) && word.length > 1 && word.length <= 5
      ? <span key={i}>{word}</span>
      : word);
  }
  return parts;
}

// 同一批卡片分轮写字号、读尺寸，避免逐卡反复触发整页布局。
function fitTitles(entries: ResizeObserverEntry[]) {
  const titles = entries.flatMap(({ target, contentRect: { width } }) => {
    const title = target.querySelector<HTMLElement>('[data-magazine-title]');
    if (!title || !width) return [];
    const roman = title.dataset.magazineTitle === 'roman';
    const max = roman ? Math.min(width * 0.174, 34) : Math.min(width * 0.164, 32);
    title.style.webkitLineClamp = 'unset';
    title.style.overflowWrap = 'normal';
    return [{ title, height: width * 0.377, low: width * 0.06, high: max, size: max }];
  });

  let pending = titles;
  for (let step = 0; step < 7 && pending.length; step++) {
    for (const { title, size } of pending) title.style.fontSize = `${size}px`;
    pending = pending.filter(item => {
      const { title, height, size } = item;
      const lineHeight = parseFloat(getComputedStyle(title).lineHeight);
      if (title.offsetHeight <= Math.min(height, lineHeight * 3.14) && title.scrollWidth <= title.clientWidth) {
        item.low = size;
      } else {
        item.high = size;
      }
      item.size = (item.low + item.high) / 2;
      return item.high > item.low;
    });
  }
  for (const { title, low } of titles) {
    title.style.fontSize = `${low}px`;
    title.style.removeProperty('-webkit-line-clamp');
    title.style.removeProperty('overflow-wrap');
  }
}

let observer: ResizeObserver | undefined;

export function MagazineSkillCover({ skillId, title, category }: {
  skillId: string;
  title: string;
  category?: string;
}) {
  const cover = useRef<HTMLDivElement>(null);
  const color = hashCoverSeed(`color:${skillId}`) % 12;
  const pattern = hashCoverSeed(`pattern:${skillId}`) % 12;
  const text = title.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0F]/gu, '')
    .replace(/\s+/g, ' ').trim() || title;

  useLayoutEffect(() => {
    const node = cover.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const sizes = observer ??= new ResizeObserver(fitTitles);
    sizes.observe(node);
    return () => sizes.unobserve(node);
  }, [text]);

  return (
    <div ref={cover} className={styles.cover} data-magazine-skill-cover={color}>
      <MagazinePattern index={pattern} className={styles.pattern} />
      <div className={styles.masthead}>
        <span className={styles.logo} style={{ maskImage: logoMask, WebkitMaskImage: logoMask }} />
        {category}
      </div>
      <div className={styles.title} data-magazine-title={han.test(text) ? 'han' : 'roman'}>
        {titleWords(text)}
      </div>
    </div>
  );
}
