import { pickSpaceIcon } from "./spaceIcons";
export type SpaceAppearance = { name: string; icon: string; agentHub?: boolean; taskCount?: number; agentRunning?: boolean; agentPage?: number };

export default function SpaceIcon({ space, className = "" }: { space: SpaceAppearance; className?: string }) {
  return <img className={className} src={space.icon || pickSpaceIcon(space.name)} alt="" draggable={false}/>;
}
