import { useEffect, useState } from "react";
import moment from "moment";
import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  SelectItem,
  Switch,
} from "@heroui/react";

import { createRoom, updateRoom } from "@api/room";
import { Room, RoomPayload } from "@/types/Room";
import { TestBasicInfo } from "@/types/Test";

interface RoomFormModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  room: Room | null;
  tests: TestBasicInfo[];
  onSuccess: () => Promise<void> | void;
}

export default function RoomFormModal({
  isOpen,
  onOpenChange,
  room,
  tests,
  onSuccess,
}: RoomFormModalProps) {
  const isEditing = Boolean(room);

  const [title, setTitle] = useState("");
  const [testId, setTestId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [maxAttempts, setMaxAttempts] = useState("");
  const [allowGuest, setAllowGuest] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    if (room) {
      setTitle(room.title ?? "");
      setTestId(
        typeof room.test === "string" ? room.test : (room.test?._id ?? ""),
      );
      setStartDate(
        room.startDate
          ? moment(room.startDate).format("YYYY-MM-DDTHH:mm")
          : "",
      );
      setEndDate(
        room.endDate ? moment(room.endDate).format("YYYY-MM-DDTHH:mm") : "",
      );
      setMaxAttempts(
        room.maxAttempts != null ? String(room.maxAttempts) : "",
      );
      setAllowGuest(room.allowGuest ?? false);
    } else {
      setTitle("");
      setTestId("");
      setStartDate(moment().format("YYYY-MM-DDTHH:mm"));
      setEndDate(moment().add(1, "day").format("YYYY-MM-DDTHH:mm"));
      setMaxAttempts("");
      setAllowGuest(false);
    }
    setErrorMessage("");
  }, [isOpen, room]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!testId) {
      setErrorMessage("Selecciona un cuestionario.");
      return;
    }

    if (!startDate || !endDate) {
      setErrorMessage("Ingresa las fechas de inicio y cierre.");
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      setErrorMessage("La fecha de cierre debe ser posterior a la de inicio.");
      return;
    }

    let parsedMaxAttempts: number | null = null;
    if (maxAttempts.trim() !== "") {
      const num = Number(maxAttempts);
      if (!Number.isInteger(num) || num < 1) {
        setErrorMessage(
          "El máximo de intentos debe ser un número entero mayor o igual a 1.",
        );
        return;
      }
      parsedMaxAttempts = num;
    }

    const payload: RoomPayload = {
      test: testId,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      maxAttempts: parsedMaxAttempts,
      allowGuest,
    };

    if (title.trim()) {
      payload.title = title.trim();
    }

    setIsSubmitting(true);
    try {
      const response = room
        ? await updateRoom(room._id, payload)
        : await createRoom(payload);

      if (response?.status === 200 || response?.status === 201) {
        await onSuccess();
        onOpenChange(false);
      } else {
        setErrorMessage("No se pudo guardar la sala.");
      }
    } catch (error: unknown) {
      const errObj = error as {
        response?: { data?: { message?: string | string[] } };
      };
      const rawMsg = errObj?.response?.data?.message;
      const msg = Array.isArray(rawMsg) ? rawMsg[0] : rawMsg;
      setErrorMessage(msg || "No se pudo guardar la sala. Intenta nuevamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size="lg"
      scrollBehavior="inside">
      <ModalContent>
        {(onClose) => (
          <form onSubmit={handleSubmit}>
            <ModalHeader className="flex flex-col gap-1">
              <span>{isEditing ? "Editar sala" : "Crear sala"}</span>
              <span className="text-xs font-normal text-default-400">
                {isEditing
                  ? "Actualiza la configuración de tu sala."
                  : "Configura los datos para abrir una nueva sala."}
              </span>
            </ModalHeader>

            <ModalBody className="gap-4">
              <Input
                label="Título de la sala (opcional)"
                placeholder="Ej. Parcial de Historia"
                variant="bordered"
                value={title}
                onValueChange={setTitle}
              />

              <Select
                isRequired
                label="Cuestionario"
                placeholder="Selecciona un cuestionario"
                variant="bordered"
                selectedKeys={testId ? [testId] : []}
                onSelectionChange={(keys) => {
                  const selected = Array.from(keys)[0];
                  setTestId(selected ? String(selected) : "");
                }}>
                {tests.map((t) => (
                  <SelectItem key={t.id} textValue={t.title}>
                    {t.title}
                  </SelectItem>
                ))}
              </Select>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  isRequired
                  type="datetime-local"
                  label="Fecha de inicio"
                  variant="bordered"
                  value={startDate}
                  onValueChange={setStartDate}
                />
                <Input
                  isRequired
                  type="datetime-local"
                  label="Fecha de cierre"
                  variant="bordered"
                  value={endDate}
                  onValueChange={setEndDate}
                />
              </div>

              <Input
                type="number"
                min={1}
                label="Máximo de intentos (opcional)"
                placeholder="Ilimitado"
                variant="bordered"
                value={maxAttempts}
                onValueChange={setMaxAttempts}
              />

              <div className="flex items-center rounded-xl border border-divider bg-content2/50 p-3.5">
                <Switch
                  size="sm"
                  isSelected={allowGuest}
                  onValueChange={setAllowGuest}>
                  Permitir invitados
                </Switch>
              </div>

              {errorMessage && (
                <p role="alert" className="text-xs text-danger font-medium">
                  {errorMessage}
                </p>
              )}
            </ModalBody>

            <ModalFooter>
              <Button
                variant="light"
                radius="full"
                onPress={onClose}
                isDisabled={isSubmitting}>
                Cancelar
              </Button>
              <Button
                type="submit"
                color="primary"
                radius="full"
                isLoading={isSubmitting}
                isDisabled={isSubmitting}
                className="font-semibold text-white">
                {isEditing ? "Guardar cambios" : "Crear sala"}
              </Button>
            </ModalFooter>
          </form>
        )}
      </ModalContent>
    </Modal>
  );
}
