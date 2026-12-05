import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import moment from "moment";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Avatar,
  Button,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Input,
  Pagination,
  Tab,
  Tabs,
  useDisclosure,
} from "@heroui/react";
import {
  LuBell,
  LuMoreVertical,
  LuPencil,
  LuPlus,
  LuPower,
  LuSearch,
} from "react-icons/lu";

import Brain from "@components/icons/lightBrain";
import JoinRoomCard from "@components/joinRoomCard";
import RoomFormModal from "@components/roomFormModal";
import Sidebar from "@components/sidebar";
import ThemeButton from "@components/themeButton";
import { deleteRoom, getRooms, updateRoom } from "@api/room";
import { getAllTest } from "@api/test";
import { Room } from "@/types/Room";
import { AuthContext } from "@context/AuthContext";
import { UserContext } from "@context/UserContext";

const PAGE_LIMIT = 10;

export default function RoomsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  const { isOpen, onOpen, onOpenChange } = useDisclosure();

  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useContext(UserContext);
  const { refreshAuthContext, isAuthenticated, logout } =
    useContext(AuthContext);

  /* ── Auth guard ── */
  useEffect(() => {
    refreshAuthContext();
    const hasToken = !!window.localStorage.getItem("token");

    if (!hasToken) {
      router.push("/auth/signIn");
    }
  }, [router, refreshAuthContext]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchQuery.trim();
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) {
          setPage(1);
        }
        return trimmed;
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const isActiveParam = filter === "all" ? undefined : filter === "active";

  /* ── Fetch rooms & tests with TanStack Query ── */
  const {
    data: roomsResponse,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: [
      "rooms",
      {
        page,
        limit: PAGE_LIMIT,
        isActive: isActiveParam,
        search: debouncedSearch,
      },
    ],
    queryFn: () =>
      getRooms({
        page,
        limit: PAGE_LIMIT,
        isActive: isActiveParam,
        search: debouncedSearch || undefined,
      }),
    enabled: isAuthenticated,
    placeholderData: keepPreviousData,
  });

  const { data: tests = [] } = useQuery({
    queryKey: ["tests"],
    queryFn: () => getAllTest().catch(() => []),
    enabled: isAuthenticated,
  });

  const refreshRooms = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["rooms"] });
  }, [queryClient]);

  const firstName = user?.fullName?.split(" ")[0] ?? "usuario";

  const handleOpenCreate = useCallback(() => {
    setEditingRoom(null);
    onOpen();
  }, [onOpen]);

  const handleOpenEdit = useCallback(
    (room: Room) => {
      setEditingRoom(room);
      onOpen();
    },
    [onOpen],
  );

  const handleToggleRoomStatus = useCallback(
    async (room: Room) => {
      try {
        const response = room.isActive
          ? await deleteRoom(room._id)
          : await updateRoom(room._id, { isActive: true });
        if (response?.status === 200) {
          await refreshRooms();
        }
      } catch {
        /* empty */
      }
    },
    [refreshRooms],
  );

  const handleFilterChange = useCallback((key: React.Key) => {
    setFilter(String(key));
    setPage(1);
  }, []);

  const rooms = useMemo(() => roomsResponse?.data ?? [], [roomsResponse?.data]);
  const totalPages = roomsResponse?.totalPages ?? 1;
  const currentPage = roomsResponse?.page ?? page;
  const totalRooms = roomsResponse?.total ?? rooms.length;

  if (!isAuthenticated) return null;

  return (
    <>
      <Head>
        <title>Salas | Quizzify</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/lightBrain.svg" sizes="any" />
      </Head>

      <div className="min-h-screen flex bg-background text-foreground">
        <Sidebar onLogout={logout} />

        {/* ════════════════════════ Main area ════════════════════════ */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* ── Top bar ── */}
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-divider bg-background/80 backdrop-blur-lg px-4 sm:px-6 lg:px-8 py-3">
            {/* Mobile logo */}
            <div className="flex lg:hidden items-center gap-2 mr-2">
              <Brain width={22} height={22} className="fill-primary" />
              <span className="text-lg font-bold text-foreground">
                Quizzify
              </span>
            </div>

            <div className="flex-1" />

            {/* Actions */}
            <ThemeButton />

            <Button
              isIconOnly
              variant="light"
              radius="full"
              size="sm"
              aria-label="Notificaciones"
              className="text-default-500">
              <LuBell size={18} />
            </Button>

            <Avatar
              name={firstName}
              size="sm"
              classNames={{
                base: "bg-primary/15 text-primary font-semibold",
              }}
            />
          </header>

          {/* ── Page content ── */}
          <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
                  Salas
                </h1>
                <p className="mt-1 text-sm text-default-500">
                  Administra tus salas, comparte códigos y consulta los
                  participantes.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  color="primary"
                  radius="full"
                  startContent={<LuPlus size={16} />}
                  onPress={handleOpenCreate}
                  className="font-semibold text-white">
                  Crear sala
                </Button>
              </div>
            </div>

            {/* Join Room */}
            <div className="mb-4">
              <JoinRoomCard horizontal />
            </div>

            {/* Rooms table */}
            <div className="rounded-2xl border border-divider bg-content1 overflow-hidden">
              <div className="flex flex-col gap-3 px-5 pt-5 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-foreground">
                    Mis salas
                  </h2>
                  {isFetching && !isLoading && (
                    <span className="text-xs text-default-400">
                      Actualizando…
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Input
                    isClearable
                    startContent={
                      <LuSearch
                        size={16}
                        className="text-default-400"
                        aria-hidden="true"
                      />
                    }
                    placeholder="Buscar por sala, código o cuestionario..."
                    variant="bordered"
                    radius="lg"
                    size="sm"
                    value={searchQuery}
                    onValueChange={setSearchQuery}
                    onClear={() => setSearchQuery("")}
                    classNames={{
                      base: "w-full sm:w-[30%]",
                      inputWrapper:
                        "h-9 bg-background border-divider shadow-none data-[hover=true]:border-primary-300",
                      input: "text-sm",
                    }}
                  />
                  <Tabs
                    size="sm"
                    variant="solid"
                    radius="full"
                    selectedKey={filter}
                    onSelectionChange={handleFilterChange}
                    classNames={{
                      tabList: "bg-content2",
                      cursor: "bg-background shadow-sm",
                      tabContent:
                        "text-sm font-medium group-data-[selected=true]:text-foreground text-default-500",
                    }}>
                    <Tab key="all" title="Todas" />
                    <Tab key="active" title="Activas" />
                    <Tab key="inactive" title="Inactivas" />
                  </Tabs>
                </div>
              </div>

              {/* Table header */}
              <div className="hidden sm:grid grid-cols-[1.3fr_1.7fr_1fr_0.9fr_1.4fr_0.9fr_80px] gap-2 px-5 py-2 text-xs font-medium text-default-400 uppercase tracking-wider border-b border-divider">
                <span>Sala</span>
                <span>Cuestionario</span>
                <span className="text-center">Código</span>
                <span className="text-center">Participantes</span>
                <span className="text-center">Vigencia</span>
                <span className="text-center">Estado</span>
                <span className="text-right">Acciones</span>
              </div>

              {/* Table rows */}
              {isLoading ? (
                <div className="flex items-center justify-center py-16 text-default-400 text-sm">
                  Cargando salas…
                </div>
              ) : rooms.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-default-400 text-sm gap-2">
                  <p>
                    {debouncedSearch
                      ? `No se encontraron salas para "${debouncedSearch}".`
                      : "No tienes salas creadas aún."}
                  </p>
                  {!debouncedSearch && (
                    <Button
                      size="sm"
                      color="primary"
                      variant="flat"
                      radius="full"
                      onPress={handleOpenCreate}>
                      Crear una sala
                    </Button>
                  )}
                </div>
              ) : (
                <ul>
                  {rooms.map((room) => {
                    const testId =
                      typeof room.test === "string"
                        ? room.test
                        : room.test?._id;
                    const testTitle =
                      typeof room.test === "string"
                        ? "Cuestionario"
                        : (room.test?.title ?? "Cuestionario");
                    const ownerId =
                      typeof room.owner === "string"
                        ? room.owner
                        : room.owner?._id;
                    const isCreator = Boolean(
                      user?._id && ownerId && ownerId === user._id,
                    );

                    return (
                      <li
                        key={room._id}
                        className="grid grid-cols-1 sm:grid-cols-[1.3fr_1.7fr_1fr_0.9fr_1.4fr_0.9fr_80px] gap-2 items-center px-5 py-3.5 border-b border-divider last:border-b-0 hover:bg-content2/50 transition-colors">
                        <NextLink
                          href={`/room/${room._id}/detail`}
                          className="text-sm font-medium text-foreground hover:text-primary transition-colors truncate block">
                          {room.title?.trim() || "—"}
                        </NextLink>

                        <div className="min-w-0">
                          {testId ? (
                            <NextLink
                              href={`/explore/${testId}`}
                              className="text-sm text-foreground hover:text-primary transition-colors truncate block">
                              {testTitle}
                            </NextLink>
                          ) : (
                            <span className="text-sm text-foreground truncate block">
                              {testTitle}
                            </span>
                          )}
                        </div>

                        <div className="flex justify-center">
                          <span className="font-mono text-sm font-semibold tracking-wider text-foreground">
                            {room.code}
                          </span>
                        </div>

                        <span className="text-sm text-center text-foreground">
                          {room.totalParticipants ?? 0}
                        </span>

                        <div className="text-xs text-center text-default-500">
                          <span>
                            {moment(room.startDate).format("DD MMM HH:mm")}
                          </span>
                          <span className="mx-1">–</span>
                          <span>
                            {moment(room.endDate).format("DD MMM HH:mm")}
                          </span>
                        </div>

                        <div className="flex justify-center">
                          <Chip
                            size="sm"
                            variant="flat"
                            radius="full"
                            classNames={{
                              base: room.isActive
                                ? "bg-primary-50 dark:bg-primary-50/10"
                                : "bg-default-100 dark:bg-default-50/10",
                              content: room.isActive
                                ? "text-xs font-medium text-primary-700 dark:text-primary-400"
                                : "text-xs font-medium text-default-500",
                            }}>
                            {room.isActive ? "Activa" : "Inactiva"}
                          </Chip>
                        </div>

                        <div className="flex items-center justify-end">
                          {isCreator && (
                            <Dropdown placement="bottom-end">
                              <DropdownTrigger>
                                <Button
                                  isIconOnly
                                  size="sm"
                                  variant="light"
                                  radius="full"
                                  aria-label={`Acciones de ${room.title || testTitle}`}
                                  className="text-default-500 hover:text-foreground">
                                  <LuMoreVertical size={18} />
                                </Button>
                              </DropdownTrigger>
                              <DropdownMenu aria-label="Acciones de la sala">
                                <DropdownItem
                                  key="edit"
                                  startContent={<LuPencil size={15} />}
                                  onPress={() => handleOpenEdit(room)}>
                                  Editar
                                </DropdownItem>
                                <DropdownItem
                                  key="toggle-active"
                                  color={room.isActive ? "danger" : "default"}
                                  className={
                                    room.isActive ? "text-danger" : undefined
                                  }
                                  startContent={<LuPower size={15} />}
                                  onPress={() => handleToggleRoomStatus(room)}>
                                  {room.isActive ? "Desactivar" : "Activar"}
                                </DropdownItem>
                              </DropdownMenu>
                            </Dropdown>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Pagination */}
              {!isLoading && totalRooms > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-divider">
                  <span className="text-xs text-default-400">
                    {totalRooms} {totalRooms === 1 ? "sala" : "salas"} en total
                  </span>
                  <Pagination
                    size="sm"
                    radius="full"
                    color="primary"
                    showControls
                    page={currentPage}
                    total={Math.max(1, totalPages)}
                    onChange={setPage}
                    classNames={{
                      cursor: "text-white font-semibold",
                    }}
                  />
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      <RoomFormModal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        room={editingRoom}
        tests={tests}
        onSuccess={refreshRooms}
      />
    </>
  );
}
