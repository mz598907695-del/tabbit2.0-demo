import tabbit from "./assets/space-3d/tabbit.svg";

// 192px variants from 妙招立体图标.
const files = import.meta.glob<string>("./assets/space-3d/*.webp", { eager: true, import: "default", query: "?url" });
const names = [
  "地球", "火箭", "宝石", "帆船", "星星",
  "公文包", "毕业帽", "调色板", "手柄", "音乐", "场记板",
  "猫咪", "熊猫", "爱心", "沙发", "月亮", "爪印",
  "文件夹", "书本", "书写笔记", "日历", "清单", "靶心",
  "灯泡", "机器人", "代码", "拼图", "图层", "积木",
  "纸飞机", "指南针", "地图", "旗帜", "图片", "奖杯",
  "对话", "双人", "购物车", "礼物", "金币", "上升趋势",
  "闪电", "星光魔杖", "大脑", "盾牌", "票券", "笑脸",
] as const;

const artwork = names.map((name) => ({ name, src: files[`./assets/space-3d/${name}.webp`] }));
export const spaceIconOptions = [{ name: "店铺", src: files["./assets/space-3d/店铺.webp"] }, { name: "Tabbit", src: tabbit }, ...artwork];
export const spaceIconByName = Object.fromEntries(spaceIconOptions.map((icon) => [icon.name, icon.src]));

const matches: [RegExp, typeof names[number]][] = [
  [/游戏|电竞|game|steam/i, "手柄"], [/工作|办公|事业|work|office/i, "公文包"],
  [/学习|课程|study|learn/i, "毕业帽"], [/阅读|读书|read/i, "书本"],
  [/设计|创意|design/i, "调色板"], [/灵感|idea/i, "灯泡"],
  [/音乐|歌|music/i, "音乐"], [/旅行|旅游|出行|travel/i, "帆船"],
  [/汽车|看车|car|nio/i, "指南针"], [/生活|家庭|家|life|home/i, "沙发"],
  [/美食|吃|餐|food/i, "笑脸"], [/电影|影视|娱乐|movie/i, "场记板"],
  [/运动|健身|体育|sport/i, "奖杯"], [/项目|project/i, "文件夹"],
  [/计划|日程|plan/i, "日历"], [/思考|研究|think/i, "大脑"],
  [/人工智能|大模型|\bai\b|gpt/i, "机器人"], [/编程|开发|code|dev/i, "代码"],
  [/社交|朋友|social/i, "双人"], [/购物|买|shop/i, "购物车"],
  [/投资|金融|股票|finance/i, "上升趋势"], [/笔记|写作|note/i, "书写笔记"],
];

export function randomSpaceIcons(count: number, used: Set<string>) {
  const available = artwork.filter(icon => !used.has(icon.src));
  const pool = available.length >= count ? available : [...artwork];
  return Array.from({length:count}, () => {
    const index = Math.floor(Math.random() * pool.length);
    return pool.splice(index, 1)[0].src;
  });
}

export function pickSpaceIcon(name: string) {
  const exact = artwork.find((icon) => icon.name === name);
  if (exact) return exact.src;
  const matched = matches.find(([rule]) => rule.test(name));
  if (matched) return spaceIconByName[matched[1]];
  const hash = Array.from(name).reduce((value, char) => (value * 31 + char.codePointAt(0)!) >>> 0, 0);
  return artwork[hash % artwork.length].src;
}
