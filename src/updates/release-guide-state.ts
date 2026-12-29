// Only this desktop release shows the tour, including fresh installations.
export const guideVersion = '0.1.25';
export const guideSlides = [
  { title:'一眼看全所有空间', description:'按 ⌥ S 打开空间总览，点击缩略图，就能切换到对应的空间。' },
  { title:'全新的左右布局', description:'地址栏和收藏栏移入右侧内容区，\n与网页连成一体。' },
  { title:'直接打开网页', description:'在地址栏输入网址，按下回车，就能在 Tabbit 里浏览网页。' },
];

export function initialGuidePage(version:string) {
  return version === guideVersion ? 0 : null;
}
