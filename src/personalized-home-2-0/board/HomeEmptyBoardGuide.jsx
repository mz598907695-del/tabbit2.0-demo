import './home-empty-board.css';
import ComposerModeIcon from '../ComposerModeIcon';
import { useHomeEmptyBoardPlacement } from './useHomeEmptyBoardPlacement';
const CARDS = [0, 1, 2, 3]

function HomeEmptyBoardArtwork({
  label,
  onAddItem,
  animated = Boolean(onAddItem),
  variant = 'empty-board',
}) {
  return <div className={"twe-artwork"}>
    <div className={"twe-stage"} data-home-empty-animated={animated}>
      {CARDS.map(card => <div key={card} className={"twe-slot"} data-home-empty-card-slot>
        <button type="button" aria-label={label} disabled={!onAddItem} onClick={onAddItem} data-home-empty-card className={`${"twe-card"} ${card === 1 ? "twe-landscape" : card === 2 ? "twe-note" : card === 3 ? "twe-weather" : ''}`}>
          {card === 0 && <>
            <div className={"twe-reminderHeading"}>
              <img src="/home/empty-board/bulb.webp" alt="" width={32} height={32} draggable={false} />
              <div className={"twe-reminderSummary"}><i /><i /></div>
            </div>
            <i className={"twe-reminderLine"} /><i className={"twe-reminderLine"} />
          </>}
          {card === 2 && <>
            <div className={"twe-iconHeading"}>
              {variant === 'ai-card' ? <>
                <img src="/home/ai-card-composer/laughing.svg" alt="" width={32} height={32} draggable={false} />
                <img src="/home/empty-board/laugh-open.webp" alt="" width={32} height={32} draggable={false} />
              </> : (
                <img src="/home/empty-board/location-pin.png" alt="" width={32} height={32} draggable={false} />
              )}
            </div>
            <div className={"twe-notePlaceholder"} aria-hidden="true"><i /><i /></div>
          </>}
          {card === 1 && <>
            <img className={"twe-landscapeLight"} src="/home/empty-board/pink-cloud.webp" alt="" width={100} height={100} draggable={false} />
            <img className={"twe-landscapeDark"} src="/home/empty-board/pink-cloud-dark.webp" alt="" width={100} height={100} draggable={false} />
          </>}
          {card === 3 && <>
            <div className={"twe-weatherHeading"}>
              <img src="/home/empty-board/weather-storm.svg" alt="" width={32} height={32} draggable={false} />
              <div className={"twe-locationPlaceholder"} aria-hidden="true"><i /><i /></div>
            </div>
            <span className={"twe-temperature"}>32°</span>
          </>}
        </button>
      </div>)}
    </div>
  </div>
}

export default function HomeEmptyBoardGuide({onAddItem}) { const ref=useHomeEmptyBoardPlacement(true); return <div ref={ref} className="board-empty" data-home-empty-animated="true"><HomeEmptyBoardArtwork label="定制我的首页" onAddItem={onAddItem}/><button type="button" className="home-empty-add" onClick={onAddItem}>定制我的首页<ComposerModeIcon name="arrow" size={14}/></button></div>; }
