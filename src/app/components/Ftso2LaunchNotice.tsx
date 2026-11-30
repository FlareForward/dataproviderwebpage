import { FTSO2_LAUNCH_AT } from "../../lib/bondLot";
import { formatFtso2LaunchNotice, getFtso2LaunchState } from "../../lib/ftso2Copy";

export function Ftso2LaunchNotice({ saleClosed }: { saleClosed: boolean }) {
  const state = getFtso2LaunchState(FTSO2_LAUNCH_AT, saleClosed);
  if (!state) return null;

  return (
    <p className="border-l-2 border-[#E85A95] pl-3 text-sm leading-relaxed text-[#FAFAFA]">
      {formatFtso2LaunchNotice(state)}
    </p>
  );
}
