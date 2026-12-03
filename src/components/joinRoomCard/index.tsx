import { useCallback, useState } from "react";
import { useRouter } from "next/router";
import moment from "moment";
import { Button, Chip, Input } from "@heroui/react";

import { joinRoomByCode } from "@api/room";

interface RoomErrorMeta {
  startDate?: string;
  endDate?: string;
  maxAttempts?: number;
}

function formatRoomError(errData?: {
  message?: string;
  meta?: RoomErrorMeta;
}): string {
  const msg = errData?.message;
  const meta = errData?.meta;

  switch (msg) {
    case "Authentication required to join this room":
      return "Debes iniciar sesión para unirte a esta sala.";
    case "Room is closed":
      return "Esta sala está cerrada.";
    case "Room has not started yet":
      return meta?.startDate
        ? `Esta sala aún no inicia. Abre el ${moment(meta.startDate).format("D MMM YYYY · HH:mm")}.`
        : "Esta sala aún no ha comenzado.";
    case "Room has already ended":
      return meta?.endDate
        ? `Esta sala ya finalizó el ${moment(meta.endDate).format("D MMM YYYY · HH:mm")}.`
        : "Esta sala ya finalizó.";
    case "Maximum attempts reached for this room":
      return meta?.maxAttempts != null
        ? `Alcanzaste el límite de ${meta.maxAttempts} intento${meta.maxAttempts === 1 ? "" : "s"} para esta sala.`
        : "Alcanzaste el máximo de intentos para esta sala.";
    default:
      return "Código inválido o sala no disponible.";
  }
}

interface JoinRoomCardProps {
  horizontal?: boolean;
}

export default function JoinRoomCard({
  horizontal = false,
}: JoinRoomCardProps) {
  const [roomCode, setRoomCode] = useState("");
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);
  const [roomError, setRoomError] = useState("");

  const router = useRouter();

  const handleJoinRoom = useCallback(async () => {
    const trimmed = roomCode.trim();
    if (!trimmed) {
      setRoomError("Ingresa un código de sala.");
      return;
    }

    setRoomError("");
    setIsJoiningRoom(true);

    try {
      const response = await joinRoomByCode(trimmed);
      if (response?.status === 200 && response.data) {
        const testField = response.data.test;
        const testId =
          typeof testField === "string" ? testField : testField?._id;

        if (testId) {
          router.push(`/test/${testId}`);
        } else {
          setRoomError("No se encontró el cuestionario de esta sala.");
        }
      } else {
        const errResponse = response as unknown as {
          data?: {
            message?: string;
            meta?: RoomErrorMeta;
          };
        };
        setRoomError(formatRoomError(errResponse?.data));
      }
    } catch {
      setRoomError("Código inválido o sala no disponible.");
    } finally {
      setIsJoiningRoom(false);
    }
  }, [roomCode, router]);

  const liveChip = (
    <Chip
      size="sm"
      variant="flat"
      radius="full"
      classNames={{
        base: "bg-primary/20",
        content: "text-xs font-semibold text-primary-300",
      }}>
      Código
    </Chip>
  );

  const codeInput = (
    <Input
      aria-label="Código para unirse"
      placeholder={horizontal ? "Código (ej. 482913)" : "Ej. 482913"}
      variant="bordered"
      radius="lg"
      size="sm"
      value={roomCode}
      onValueChange={(val) => {
        if (roomError) setRoomError("");
        setRoomCode(val);
      }}
      className={horizontal ? "w-full sm:w-52" : undefined}
      classNames={{
        inputWrapper: `${
          horizontal ? "h-10" : "h-11"
        } bg-white/10 border-white/20 shadow-none data-[hover=true]:border-primary-300 group-data-[focus=true]:border-primary`,
        input:
          "text-base font-semibold text-white text-center tracking-[0.2em] placeholder:text-white/40 placeholder:tracking-normal placeholder:font-normal",
      }}
    />
  );

  const submitButton = (
    <Button
      type="submit"
      color="primary"
      radius="full"
      isLoading={isJoiningRoom}
      isDisabled={isJoiningRoom}
      className={`${
        horizontal ? "h-10 px-5 shrink-0" : "w-full mt-1"
      } font-semibold text-white`}>
      Unirse a la sala
    </Button>
  );

  if (horizontal) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleJoinRoom();
        }}
        className="rounded-2xl bg-[linear-gradient(135deg,#1E1B2B_0%,#322E47_100%)] px-5 py-3 text-white flex flex-col gap-1.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {liveChip}
            <div className="flex items-baseline gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold leading-snug">
                Únete a una sala con código
              </h3>
              <span className="text-xs text-white/65 hidden sm:inline">
                Ingresa el código para entrar al cuestionario
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto">
            {codeInput}
            {submitButton}
          </div>
        </div>

        {roomError && (
          <p role="alert" className="text-xs text-rose-300 font-medium md:text-right">
            {roomError}
          </p>
        )}
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleJoinRoom();
      }}
      className="rounded-2xl bg-[linear-gradient(135deg,#1E1B2B_0%,#322E47_100%)] p-5 text-white flex flex-col justify-between gap-3">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-white/70">Unirse a una sala</span>
          {liveChip}
        </div>

        <h3 className="text-base font-bold leading-snug">
          Únete con un código
        </h3>

        <div>
          <p className="text-xs text-white/60 mb-1.5">Código para unirse</p>
          {codeInput}
        </div>

        {roomError && (
          <p role="alert" className="text-xs text-rose-300 font-medium">
            {roomError}
          </p>
        )}
      </div>

      {submitButton}
    </form>
  );
}
