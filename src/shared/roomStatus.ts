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
      baseClass: "bg-default-100 dark:bg-default-50/10",
      contentClass: "text-xs font-medium text-default-500",
    };
  }

  const now = moment();
  const start = moment(room.startDate);
  const end = moment(room.endDate);

  if (start.isValid() && now.isBefore(start)) {
    return {
      label: "Programada",
      baseClass: "bg-warning-50 dark:bg-warning-50/15",
      contentClass: "text-xs font-medium text-warning-700 dark:text-warning-400",
    };
  }

  if (end.isValid() && now.isAfter(end)) {
    return {
      label: "Vencida",
      baseClass: "bg-danger-50 dark:bg-danger-50/15",
      contentClass: "text-xs font-medium text-danger-600 dark:text-danger-400",
    };
  }

  return {
    label: "Activa",
    baseClass: "bg-primary-50 dark:bg-primary-50/10",
    contentClass: "text-xs font-medium text-primary-700 dark:text-primary-400",
  };
}
