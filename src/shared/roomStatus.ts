import moment from "moment";

export interface RoomStatusMeta {
  label: "Inactiva" | "Programada" | "Vencida" | "Activa";
  baseClass: string;
  contentClass: string;
}

export function getRoomStatusMeta(room: {
  isActive: boolean;
  startDate: string;
  endDate: string;
}): RoomStatusMeta {
  if (!room.isActive) {
    return {
      label: "Inactiva",
      baseClass: "bg-violet-500/15",
      contentClass: "text-xs font-medium text-violet-700 dark:text-violet-400",
    };
  }

  const now = moment();
  const start = moment(room.startDate);
  const end = moment(room.endDate);

  if (start.isValid() && now.isBefore(start)) {
    return {
      label: "Programada",
      baseClass: "bg-amber-500/15",
      contentClass: "text-xs font-medium text-amber-700 dark:text-amber-400",
    };
  }

  if (end.isValid() && now.isAfter(end)) {
    return {
      label: "Vencida",
      baseClass: "bg-red-500/15",
      contentClass: "text-xs font-medium text-red-600 dark:text-red-400",
    };
  }

  return {
    label: "Activa",
    baseClass: "bg-emerald-500/15",
    contentClass: "text-xs font-medium text-emerald-700 dark:text-emerald-400",
  };
}
