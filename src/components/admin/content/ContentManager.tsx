import { useState, useEffect, type CSSProperties, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Edit,
  Trash2,
  GripVertical,
  Layers,
  FolderOpen,
  FileText,
  EyeOff,
  Image,
  MoreVertical,
  Lock,
  Clock,
  Calendar,
  Loader2,
  Copy,
  Check,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ModuleModal, Module, Submodule, Lesson } from "./ModuleModal";
import { SubmoduleModal } from "./SubmoduleModal";
import { LessonModal } from "./LessonModal";
import { toast } from "sonner";
import { 
  useModules, 
  useReorderModules, 
  useReorderLessons, 
  useReorderSubmoduleLessons,
  useMoveLesson,
  useConvertModuleToSubmodule,
  useConvertSubmoduleToModule
} from "@/hooks/useContent";
import { productsApi } from "@/lib/api/products";
import { lessonsApi } from "@/lib/api/lessons";
import { useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  pointerWithin,
  closestCenter,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type SortableData =
  | { type: "module"; module: Module }
  | { type: "submodule"; moduleId: string; submodule: Submodule }
  | { type: "convert-submodule-zone"; targetModuleId: string }
  | {
      type: "lesson";
      moduleId: string;
      parentType: "module" | "submodule";
      parentId: string;
      submoduleId?: string;
      lesson: Lesson;
    }
  | { type: "module-container"; moduleId: string }
  | { type: "submodule-container"; moduleId: string; submoduleId: string };

interface ContentManagerProps {
  productId: string;
  productName: string;
  /** Domínio personalizado do projeto (área do aluno), ex.: localhost */
  appDomain?: string;
}

// Transform API data to local UI format
const transformApiModules = (apiModules: unknown[]): Module[] => {
  if (!apiModules || !Array.isArray(apiModules)) return [];
  return apiModules.map((m: Record<string, unknown>, index) => ({
    id: m.id as string || `m_${index}`,
    title: m.title as string || "",
    description: m.description as string || "",
    coverImage: m.coverImage as string,
    order: m.order as number || index + 1,
    isPublished: m.isPublished as boolean ?? m.status === "published",
    releaseType: (m.releaseType as "released" | "days_after" | "specific_date") || "released",
    releaseDays: m.releaseDays as number,
    releaseDate: m.releaseDate as string,
    submodules: ((m.submodules as unknown[]) || []).map((s: Record<string, unknown>, sIndex) => ({
      id: s.id as string || `sm_${sIndex}`,
      title: s.title as string || "",
      description: s.description as string || "",
      coverImage: s.coverImage as string,
      order: s.order as number || sIndex + 1,
      isPublished: s.isPublished as boolean ?? s.status === "published",
      releaseType: (s.releaseType as "released" | "days_after" | "specific_date") || "released",
      releaseDays: s.releaseDays as number,
      releaseDate: s.releaseDate as string,
      lessons: ((s.lessons as unknown[]) || []).map((l: Record<string, unknown>, lIndex) => ({
        id: l.id as string || `l_${lIndex}`,
        title: l.title as string || "",
        description: l.description as string || "",
        order: l.order as number || lIndex + 1,
        isPublished: l.isPublished as boolean ?? l.status === "published",
        content: (l.content as Lesson["content"]) || { downloads: [] },
      })),
    })),
    lessons: ((m.lessons as unknown[]) || []).map((l: Record<string, unknown>, lIndex) => ({
      id: l.id as string || `l_${lIndex}`,
      title: l.title as string || "",
      description: l.description as string || "",
      order: l.order as number || lIndex + 1,
      isPublished: l.isPublished as boolean ?? l.status === "published",
      content: (l.content as Lesson["content"]) || { downloads: [] },
    })),
  }));
};

export function ContentManager({ productId, productName, appDomain }: ContentManagerProps) {
  // Fetch modules from API
  const { data: apiModules, isLoading, refetch } = useModules(productId);
  
  const reorderModulesMutation = useReorderModules(productId);
  const reorderLessonsMutation = useReorderLessons(productId);
  const reorderSubmoduleLessonsMutation = useReorderSubmoduleLessons(productId);
  const moveLessonMutation = useMoveLesson(productId);
  const convertModuleToSubmoduleMutation = useConvertModuleToSubmodule(productId);
  const convertSubmoduleToModuleMutation = useConvertSubmoduleToModule(productId);
  const queryClient = useQueryClient();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  const [modules, setModules] = useState<Module[]>([]);
  const [isApiSaving, setIsApiSaving] = useState(false);
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const [expandedSubmodules, setExpandedSubmodules] = useState<string[]>([]);
  const [activeData, setActiveData] = useState<SortableData | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Base pública do aluno: usa o domínio personalizado do projeto se houver,
  // senão cai no domínio atual (evita vazar localhost quando há domínio próprio).
  const publicBase = appDomain
    ? `https://${appDomain.replace(/^https?:\/\//, "").replace(/\/$/, "")}`
    : window.location.origin;

  // Copy a full public link (project domain + student route) to the clipboard
  const copyPublicUrl = (highlightId: string, path: string, label: string) => {
    const url = `${publicBase}${path}`;
    navigator.clipboard.writeText(url);
    setCopiedId(highlightId);
    toast.success(`Link ${label} copiado!`, { description: url });
    setTimeout(() => setCopiedId((prev) => (prev === highlightId ? null : prev)), 2000);
  };

  const handleCopyLessonUrl = (lessonId: string) =>
    copyPublicUrl(lessonId, `/student/lesson/${lessonId}`, "da aula");

  const handleCopyModuleUrl = (moduleId: string) =>
    copyPublicUrl(moduleId, `/student/product/${productId}?module=${moduleId}`, "do módulo");

  // Sub-módulos não têm rota própria: o link abre o produto no módulo pai (onde aparecem)
  const handleCopySubmoduleUrl = (submoduleId: string, parentModuleId: string) =>
    copyPublicUrl(submoduleId, `/student/product/${productId}?module=${parentModuleId}`, "do sub-módulo");

  // Sync API data to local state - replace all to avoid duplication
  useEffect(() => {
    if (apiModules) {
      const transformed = transformApiModules(apiModules as unknown[]);
      // Always replace modules completely to avoid duplication
      setModules(transformed);
      // Auto-expand first modules only on initial load
      if (transformed.length > 0 && expandedModules.length === 0) {
        setExpandedModules(transformed.slice(0, 2).map(m => m.id));
        const firstSubmodules = transformed.flatMap(m => m.submodules.slice(0, 1).map(s => s.id));
        setExpandedSubmodules(firstSubmodules);
      }
    } else {
      // Clear modules if API returns empty/null
      setModules([]);
    }
  }, [apiModules]);

  // Modal states
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [submoduleModalOpen, setSubmoduleModalOpen] = useState(false);
  const [lessonModalOpen, setLessonModalOpen] = useState(false);

  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [editingSubmodule, setEditingSubmodule] = useState<Submodule | null>(null);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [parentModuleId, setParentModuleId] = useState<string | null>(null);
  const [parentSubmoduleId, setParentSubmoduleId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: "module" | "submodule" | "lesson";
    id: string;
    name: string;
    parentId?: string;
    grandParentId?: string;
  } | null>(null);

  const toggleModule = (moduleId: string) => {
    setExpandedModules(prev =>
      prev.includes(moduleId)
        ? prev.filter(id => id !== moduleId)
        : [...prev, moduleId]
    );
  };

  const toggleSubmodule = (submoduleId: string) => {
    setExpandedSubmodules(prev =>
      prev.includes(submoduleId)
        ? prev.filter(id => id !== submoduleId)
        : [...prev, submoduleId]
    );
  };

  // Module handlers
  const handleAddModule = () => {
    setEditingModule(null);
    setModuleModalOpen(true);
  };

  const handleEditModule = (module: Module) => {
    setEditingModule(module);
    setModuleModalOpen(true);
  };

  const handleSaveModule = async (data: Partial<Module>) => {
    setIsApiSaving(true);
    try {
      if (editingModule) {
        // Update existing module via API
        await productsApi.updateModule(productId, editingModule.id, {
          title: data.title,
          description: data.description,
          coverImage: data.coverImage,
          isPublished: data.isPublished,
          releaseType: data.releaseType,
          releaseDays: data.releaseDays,
          releaseDate: data.releaseDate,
        });
        toast.success("Módulo atualizado!");
        // Refetch to get fresh data from API
        await refetch();
      } else {
        // Create new module via API
        const created = await productsApi.createModule(productId, {
          title: data.title,
          description: data.description,
          coverImage: data.coverImage,
          isPublished: data.isPublished,
          releaseType: data.releaseType,
          releaseDays: data.releaseDays,
          releaseDate: data.releaseDate,
          order: modules.length + 1,
        });
        toast.success("Módulo criado!");
      }
      // Refetch to get fresh data from API (avoids duplication)
      await refetch();
    } catch (error) {
      toast.error("Erro ao salvar módulo");
    } finally {
      setIsApiSaving(false);
    }
  };

  // Submodule handlers
  const handleAddSubmodule = (moduleId: string) => {
    setEditingSubmodule(null);
    setParentModuleId(moduleId);
    setSubmoduleModalOpen(true);
  };

  const handleEditSubmodule = (moduleId: string, submodule: Submodule) => {
    setEditingSubmodule(submodule);
    setParentModuleId(moduleId);
    setSubmoduleModalOpen(true);
  };

  const handleSaveSubmodule = async (data: Partial<Submodule>) => {
    if (!parentModuleId) return;
    
    setIsApiSaving(true);
    try {
      if (editingSubmodule) {
        // Update via API
        await lessonsApi.updateSubmodule(editingSubmodule.id, {
          title: data.title,
          description: data.description,
          coverImage: data.coverImage,
          isPublished: data.isPublished,
          releaseType: data.releaseType,
          releaseDays: data.releaseDays,
          releaseDate: data.releaseDate,
        });
        toast.success("Sub-módulo atualizado!");
        // Refetch to get fresh data from API
        await refetch();
      } else {
        // Create via API
        const created = await lessonsApi.createSubmodule(parentModuleId, {
          title: data.title,
          description: data.description,
          coverImage: data.coverImage,
          isPublished: data.isPublished,
          releaseType: data.releaseType,
          releaseDays: data.releaseDays,
          releaseDate: data.releaseDate,
        });
        toast.success("Sub-módulo criado!");
      }
      // Refetch to get fresh data from API (avoids duplication)
      await refetch();
    } catch (error) {
      toast.error("Erro ao salvar sub-módulo");
    } finally {
      setIsApiSaving(false);
    }
  };

  // Lesson handlers
  const handleAddLesson = (moduleId: string, submoduleId?: string) => {
    setEditingLesson(null);
    setParentModuleId(moduleId);
    setParentSubmoduleId(submoduleId || null);
    setLessonModalOpen(true);
  };

  const handleEditLesson = (moduleId: string, lesson: Lesson, submoduleId?: string) => {
    setEditingLesson(lesson);
    setParentModuleId(moduleId);
    setParentSubmoduleId(submoduleId || null);
    setLessonModalOpen(true);
  };

  const handleSaveLesson = async (data: Partial<Lesson>) => {
    if (!parentModuleId) return;

    setIsApiSaving(true);
    try {
      if (editingLesson) {
        // Update via API
        await lessonsApi.update(editingLesson.id, {
          title: data.title,
          description: data.description,
          status: data.isPublished ? 'published' : 'draft',
          content: (data.content ?? {}) as Record<string, unknown>,
        });
        toast.success("Aula atualizada!");
        // Refetch to get fresh data from API
        await refetch();
      } else {
        // Create via API
        const created = await lessonsApi.create({
          moduleId: parentModuleId,
          submoduleId: parentSubmoduleId || undefined,
          productId,
          title: data.title || "",
          description: data.description,
          isPublished: data.isPublished ?? true,
          isFree: false,
          content: data.content as any,
        });
        toast.success("Aula criada!");
      }
      // Refetch to get fresh data from API (avoids duplication)
      await refetch();
    } catch (error) {
      toast.error("Erro ao salvar aula");
    } finally {
      setIsApiSaving(false);
    }
  };

  // Delete handlers
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setIsApiSaving(true);
    try {
      if (deleteTarget.type === "module") {
        await productsApi.deleteModule(productId, deleteTarget.id);
      } else if (deleteTarget.type === "submodule") {
        await lessonsApi.deleteSubmodule(deleteTarget.id);
      } else if (deleteTarget.type === "lesson") {
        await lessonsApi.delete(deleteTarget.id);
      }

      toast.success(`${deleteTarget.type === "module" ? "Módulo" : deleteTarget.type === "submodule" ? "Sub-módulo" : "Aula"} removido!`);
      setDeleteTarget(null);
      // Invalidate student cache to ensure they see updated content
      queryClient.invalidateQueries({ queryKey: ['student', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      // Refetch to get fresh data from API (avoids duplication)
      await refetch();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error(`Erro ao remover ${deleteTarget.type === "module" ? "módulo" : deleteTarget.type === "submodule" ? "sub-módulo" : "aula"}`);
    } finally {
      setIsApiSaving(false);
    }
  };

  const getTotalLessons = (module: Module): number => {
    const directLessons = module.lessons.length;
    const submoduleLessons = module.submodules.reduce((acc, s) => acc + s.lessons.length, 0);
    return directLessons + submoduleLessons;
  };

  const handleModuleReorder = async (newOrder: Module[]) => {
    const moduleIds = newOrder.map(m => m.id);
    try {
      await reorderModulesMutation.mutateAsync(moduleIds);
      await refetch();
    } catch (error) {
      console.error('Error reordering modules:', error);
    }
  };

  const reorderModules = (activeId: string, overId: string) => {
    if (activeId === overId) return;

    const oldIndex = modules.findIndex(m => m.id === activeId);
    const newIndex = modules.findIndex(m => m.id === overId);
    if (oldIndex === -1 || newIndex === -1) return;

    const newOrder = arrayMove(modules, oldIndex, newIndex);
    setModules(newOrder);
    void handleModuleReorder(newOrder);
  };

  const handleSubmoduleReorder = async (moduleId: string, newOrder: Submodule[]) => {
    const submoduleIds = newOrder.map(s => s.id);
    try {
      await lessonsApi.reorderSubmodules(moduleId, submoduleIds);
      await refetch();
    } catch (error) {
      console.error('Error reordering submodules:', error);
      toast.error("Erro ao reordenar sub-módulos");
    }
  };

  const reorderSubmodules = (moduleId: string, activeSubmoduleId: string, overSubmoduleId: string) => {
    if (activeSubmoduleId === overSubmoduleId) return;

    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    if (moduleIndex === -1) return;

    const module = modules[moduleIndex];
    const submodules = module.submodules;
    const oldIndex = submodules.findIndex(s => s.id === activeSubmoduleId);
    const newIndex = submodules.findIndex(s => s.id === overSubmoduleId);
    if (oldIndex === -1 || newIndex === -1) return;

    const newSubmodules = arrayMove(submodules, oldIndex, newIndex);
    const newModules = [...modules];
    newModules[moduleIndex] = {
      ...module,
      submodules: newSubmodules,
    };

    setModules(newModules);
    void handleSubmoduleReorder(moduleId, newSubmodules);
  };

  const handleLessonReorder = async (moduleId: string, lessonIds: string[]) => {
    try {
      await reorderLessonsMutation.mutateAsync({ moduleId, lessonIds });
      await refetch();
    } catch (error) {
      console.error('Error reordering lessons:', error);
    }
  };

  const reorderModuleLessons = (moduleId: string, activeLessonId: string, overLessonId: string) => {
    if (activeLessonId === overLessonId) return;

    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    if (moduleIndex === -1) return;

    const module = modules[moduleIndex];
    const lessons = module.lessons;
    const oldIndex = lessons.findIndex(l => l.id === activeLessonId);
    const newIndex = lessons.findIndex(l => l.id === overLessonId);
    if (oldIndex === -1 || newIndex === -1) return;

    const newLessons = arrayMove(lessons, oldIndex, newIndex);
    const newModules = [...modules];
    newModules[moduleIndex] = {
      ...module,
      lessons: newLessons,
    };
    setModules(newModules);
    void handleLessonReorder(moduleId, newLessons.map(l => l.id));
  };

  const handleSubmoduleLessonReorder = async (submoduleId: string, lessonIds: string[]) => {
    try {
      await reorderSubmoduleLessonsMutation.mutateAsync({ submoduleId, lessonIds });
      await refetch();
    } catch (error) {
      console.error('Error reordering submodule lessons:', error);
    }
  };

  const reorderSubmoduleLessons = (
    moduleId: string,
    submoduleId: string,
    activeLessonId: string,
    overLessonId: string,
  ) => {
    if (activeLessonId === overLessonId) return;

    const moduleIndex = modules.findIndex(m => m.id === moduleId);
    if (moduleIndex === -1) return;

    const module = modules[moduleIndex];
    const submoduleIndex = module.submodules.findIndex(s => s.id === submoduleId);
    if (submoduleIndex === -1) return;

    const submodule = module.submodules[submoduleIndex];
    const lessons = submodule.lessons;
    const oldIndex = lessons.findIndex(l => l.id === activeLessonId);
    const newIndex = lessons.findIndex(l => l.id === overLessonId);
    if (oldIndex === -1 || newIndex === -1) return;

    const newLessons = arrayMove(lessons, oldIndex, newIndex);
    const newSubmodules = [...module.submodules];
    newSubmodules[submoduleIndex] = {
      ...submodule,
      lessons: newLessons,
    };

    const newModules = [...modules];
    newModules[moduleIndex] = {
      ...module,
      submodules: newSubmodules,
    };

    setModules(newModules);
    void handleSubmoduleLessonReorder(submoduleId, newLessons.map(l => l.id));
  };

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as SortableData | undefined;
    setActiveData(data ?? null);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeDataLocal = active.data.current as SortableData | undefined;
    const overData = over.data.current as SortableData | undefined;

    if (!activeDataLocal || !overData) return;

    if (
      (activeDataLocal.type === "lesson" || activeDataLocal.type === "submodule") &&
      overData.type === "module-container"
    ) {
      const moduleId = overData.moduleId;
      if (!expandedModules.includes(moduleId)) {
        setExpandedModules(prev => [...prev, moduleId]);
      }
    }

    if (
      activeDataLocal.type === "lesson" &&
      overData.type === "submodule-container"
    ) {
      const submoduleId = overData.submoduleId;
      if (!expandedSubmodules.includes(submoduleId)) {
        setExpandedSubmodules(prev => [...prev, submoduleId]);
      }
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const activeDataLocal = active.data.current as SortableData | undefined;
    const overData = over?.data.current as SortableData | undefined;

    if (!activeDataLocal || !over) {
      setActiveData(null);
      return;
    }

    if (active.id === over.id && (!overData || (overData.type !== "module-container" && overData.type !== "submodule-container"))) {
      setActiveData(null);
      return;
    }

    if (activeDataLocal.type === "module") {
      if (overData?.type === "convert-submodule-zone") {
        const sourceModuleId = activeDataLocal.module.id;
        const targetModuleId = overData.targetModuleId;
        if (sourceModuleId !== targetModuleId) {
          void handleConvertToSubmodule(sourceModuleId, targetModuleId);
        }
      } else if (overData?.type === "module") {
        reorderModules(active.id.toString(), over.id.toString());
      } else if (overData?.type === "module-container") {
        const targetModuleId = overData.moduleId;
        const sourceModuleId = activeDataLocal.module.id;
        if (targetModuleId !== sourceModuleId) {
          reorderModules(sourceModuleId, targetModuleId);
        }
      }
    } else if (activeDataLocal.type === "submodule") {
      if (overData?.type === "submodule" && overData.moduleId === activeDataLocal.moduleId) {
        reorderSubmodules(activeDataLocal.moduleId, activeDataLocal.submodule.id, overData.submodule.id);
      } else if (overData?.type === "module-container") {
        const targetModuleId = overData.moduleId;
        if (targetModuleId !== activeDataLocal.moduleId) {
          void handleMoveSubmodule(activeDataLocal.submodule.id, activeDataLocal.moduleId, targetModuleId);
        }
      }
    } else if (activeDataLocal.type === "lesson") {
      if (overData?.type === "lesson") {
        if (
          activeDataLocal.parentType === "module" &&
          overData.parentType === "module" &&
          activeDataLocal.parentId === overData.parentId
        ) {
          reorderModuleLessons(activeDataLocal.moduleId, activeDataLocal.lesson.id, overData.lesson.id);
        } else if (
          activeDataLocal.parentType === "submodule" &&
          overData.parentType === "submodule" &&
          activeDataLocal.parentId === overData.parentId &&
          activeDataLocal.submoduleId
        ) {
          reorderSubmoduleLessons(
            activeDataLocal.moduleId,
            activeDataLocal.submoduleId,
            activeDataLocal.lesson.id,
            overData.lesson.id,
          );
        } else {
          if (overData.parentType === "module") {
            void handleMoveLesson(activeDataLocal.lesson.id, overData.moduleId);
          } else if (overData.parentType === "submodule") {
            void handleMoveLesson(activeDataLocal.lesson.id, overData.moduleId, overData.submoduleId);
          }
        }
      } else if (overData?.type === "module-container") {
        if (overData.moduleId !== activeDataLocal.moduleId) {
          void handleMoveLesson(activeDataLocal.lesson.id, overData.moduleId);
        }
      } else if (overData?.type === "submodule-container") {
        if (overData.submoduleId !== activeDataLocal.submoduleId) {
          void handleMoveLesson(activeDataLocal.lesson.id, overData.moduleId, overData.submoduleId);
        }
      }
    }

    setActiveData(null);
  };

  const handleConvertToSubmodule = async (moduleId: string, targetModuleId: string) => {
    if (moduleId === targetModuleId) return;
    try {
      await convertModuleToSubmoduleMutation.mutateAsync({ moduleId, targetModuleId });
      await refetch();
    } catch (error) {
      console.error('Error converting module to submodule:', error);
    }
  };

  const handleConvertSubmoduleToModule = async (submoduleId: string) => {
    try {
      await convertSubmoduleToModuleMutation.mutateAsync({ submoduleId });
      await refetch();
    } catch (error) {
      console.error('Error converting submodule to module:', error);
    }
  };

  const handleMoveSubmodule = async (submoduleId: string, fromModuleId: string, toModuleId: string) => {
    try {
      await lessonsApi.moveSubmodule(submoduleId, toModuleId);
      await refetch();
    } catch (error) {
      console.error('Error moving submodule:', error, { submoduleId, fromModuleId, toModuleId });
      toast.error("Erro ao mover sub-módulo");
      await refetch();
    }
  };

  const handleMoveLesson = async (lessonId: string, toModuleId: string, toSubmoduleId?: string) => {
    try {
      await moveLessonMutation.mutateAsync({ lessonId, targetModuleId: toModuleId, targetSubmoduleId: toSubmoduleId });
      await refetch();
    } catch (error) {
      console.error('Error moving lesson:', error);
    }
  };

  const getReleaseIcon = (module: Module | Submodule) => {
    if (module.releaseType === "days_after") {
      return <Clock className="h-3 w-3" />;
    }
    if (module.releaseType === "specific_date") {
      return <Calendar className="h-3 w-3" />;
    }
    return null;
  };

  const getReleaseLabel = (module: Module | Submodule) => {
    if (module.releaseType === "days_after") {
      return `${module.releaseDays} dias`;
    }
    if (module.releaseType === "specific_date" && module.releaseDate) {
      return new Date(module.releaseDate).toLocaleDateString("pt-BR");
    }
    return null;
  };

  const renderDragOverlay = () => {
    if (!activeData) return null;

    if (activeData.type === "module") {
      const module = activeData.module;
      return (
        <div className="rounded-lg border border-border bg-card p-4 shadow-lg w-[600px]">
          <div className="flex items-center gap-3">
            <GripVertical className="h-4 w-4 text-muted-foreground" />
            {module.coverImage ? (
              <img
                src={module.coverImage}
                alt=""
                className="h-10 w-16 rounded object-cover shrink-0"
              />
            ) : (
              <div className="h-10 w-16 rounded bg-muted flex items-center justify-center shrink-0">
                <Image className="h-4 w-4 text-muted-foreground" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <span className="font-medium truncate block">{module.title}</span>
              <p className="text-xs text-muted-foreground">
                {module.submodules.length} sub-módulo{module.submodules.length !== 1 ? "s" : ""} •{" "}
                {getTotalLessons(module)} aula{getTotalLessons(module) !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (activeData.type === "submodule") {
      const { submodule } = activeData;
      return (
        <div className="rounded-lg border border-border bg-card p-3 shadow-lg w-[500px]">
          <div className="flex items-center gap-3">
            <GripVertical className="h-4 w-4 text-muted-foreground" />
            <FolderOpen className="h-4 w-4 text-secondary shrink-0" />
            <span className="text-sm font-medium truncate">
              {submodule.title}
            </span>
          </div>
        </div>
      );
    }

    if (activeData.type === "lesson") {
      const { lesson } = activeData;
      return (
        <div className="rounded-lg border border-border bg-card p-3 shadow-lg w-[500px]">
          <div className="flex items-center gap-3">
            <GripVertical className="h-4 w-4 text-muted-foreground" />
            <FileText className="h-4 w-4 text-primary shrink-0" />
            <span className="text-sm truncate">
              {lesson.title}
            </span>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-6">
      <Card className="border-border bg-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="font-display flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" />
                Estrutura do Conteúdo
              </CardTitle>
              <CardDescription>
                Gerencie módulos, sub-módulos e aulas de "{productName}". Arraste para reorganizar.
              </CardDescription>
            </div>
            <Button className="gap-2" onClick={handleAddModule}>
              <Plus className="h-4 w-4" />
              Novo Módulo
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {modules.length === 0 ? (
            <div className="text-center py-12">
              <Layers className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Nenhum módulo criado</h3>
              <p className="text-muted-foreground mb-4">
                Comece criando o primeiro módulo do seu conteúdo.
              </p>
              <Button className="gap-2" onClick={handleAddModule}>
                <Plus className="h-4 w-4" />
                Criar Primeiro Módulo
              </Button>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={(args) => {
                // Prefer the item directly under the pointer (lesson/submodule/module)
                // over large container droppables (module-drop-*, submodule-drop-*)
                const pointerHits = pointerWithin(args);
                if (pointerHits.length > 0) {
                  const specific = pointerHits.filter(
                    ({ id }) =>
                      !String(id).startsWith("module-drop-") &&
                      !String(id).startsWith("submodule-drop-") &&
                      !String(id).startsWith("convert-submodule-zone-")
                  );
                  return specific.length > 0 ? specific : pointerHits;
                }
                return closestCenter(args);
              }}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={modules.map(m => m.id)} strategy={verticalListSortingStrategy}>
                {modules.map((module) => (
                  <SortableItem
                    key={module.id}
                    id={module.id}
                    data={{ type: "module", module }}
                  >
                    {({ setNodeRef, style, attributes, listeners }) => (
                      <ModuleDropZone moduleId={module.id}>
                        <div
                          ref={setNodeRef}
                          style={style}
                          className="rounded-lg border border-border bg-card overflow-hidden"
                        >
                          <div className="flex items-center gap-3 p-4 bg-muted/30">
                            <button
                              type="button"
                              className="flex items-center justify-center h-6 w-6 cursor-grab shrink-0"
                              {...attributes}
                              {...listeners}
                            >
                              <GripVertical className="h-4 w-4 text-muted-foreground" />
                            </button>
                            <button
                              onClick={() => toggleModule(module.id)}
                              className="shrink-0"
                            >
                              {expandedModules.includes(module.id) ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </button>
                            {module.coverImage ? (
                              <img
                                src={module.coverImage}
                                alt=""
                                className="h-10 w-16 rounded object-cover shrink-0"
                              />
                            ) : (
                              <div className="h-10 w-16 rounded bg-muted flex items-center justify-center shrink-0">
                                <Image className="h-4 w-4 text-muted-foreground" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-medium truncate">{module.title}</span>
                                {!module.isPublished && (
                                  <Badge variant="secondary" className="shrink-0">
                                    <EyeOff className="h-3 w-3 mr-1" />
                                    Rascunho
                                  </Badge>
                                )}
                                {module.releaseType !== "released" && (
                                  <Badge variant="outline" className="shrink-0 gap-1">
                                    <Lock className="h-3 w-3" />
                                    {getReleaseIcon(module)}
                                    {getReleaseLabel(module)}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {module.submodules.length} sub-módulo{module.submodules.length !== 1 ? "s" : ""} •{" "}
                                {getTotalLessons(module)} aula{getTotalLessons(module) !== 1 ? "s" : ""}
                              </p>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleEditModule(module)}>
                                  <Edit className="h-4 w-4 mr-2" />
                                  Editar Módulo
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleCopyModuleUrl(module.id)}>
                                  {copiedId === module.id ? (
                                    <Check className="h-4 w-4 mr-2 text-green-600" />
                                  ) : (
                                    <Copy className="h-4 w-4 mr-2" />
                                  )}
                                  Copiar Link
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleAddSubmodule(module.id)}>
                                  <FolderOpen className="h-4 w-4 mr-2" />
                                  Adicionar Sub-Módulo
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleAddLesson(module.id)}>
                                  <FileText className="h-4 w-4 mr-2" />
                                  Adicionar Aula
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {modules.filter(m => m.id !== module.id).length > 0 && (
                                  <>
                                    <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                                      Converter em sub-módulo de:
                                    </DropdownMenuItem>
                                    {modules.filter(m => m.id !== module.id).map(targetModule => (
                                      <DropdownMenuItem
                                        key={targetModule.id}
                                        onClick={() => handleConvertToSubmodule(module.id, targetModule.id)}
                                      >
                                        <FolderOpen className="h-4 w-4 mr-2" />
                                        {targetModule.title}
                                      </DropdownMenuItem>
                                    ))}
                                    <DropdownMenuSeparator />
                                  </>
                                )}
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => setDeleteTarget({
                                    type: "module",
                                    id: module.id,
                                    name: module.title,
                                  })}
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Excluir Módulo
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>

                          <AnimatePresence>
                            {expandedModules.includes(module.id) && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <div className="p-4 pt-2 pl-12 space-y-2">
                                  <SortableContext
                                    items={module.lessons.map(lesson => lesson.id)}
                                    strategy={verticalListSortingStrategy}
                                  >
                                    {module.lessons.map((lesson) => (
                                      <SortableItem
                                        key={lesson.id}
                                        id={lesson.id}
                                        data={{
                                          type: "lesson",
                                          moduleId: module.id,
                                          parentType: "module",
                                          parentId: module.id,
                                          lesson,
                                        }}
                                      >
                                        {({ setNodeRef, style, attributes, listeners }) => (
                                          <div
                                            ref={setNodeRef}
                                            style={style}
                                            className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                                          >
                                            <button
                                              type="button"
                                              className="flex items-center justify-center h-6 w-6 cursor-grab shrink-0"
                                              {...attributes}
                                              {...listeners}
                                            >
                                              <GripVertical className="h-4 w-4 text-muted-foreground" />
                                            </button>
                                            <FileText className="h-4 w-4 text-primary shrink-0" />
                                            <div className="flex-1 min-w-0">
                                              <span className="text-sm truncate block">{lesson.title}</span>
                                            </div>
                                            {!lesson.isPublished && (
                                              <EyeOff className="h-3 w-3 text-muted-foreground shrink-0" />
                                            )}
                                            <div className="flex items-center gap-1 shrink-0">
                                              <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7"
                                                title="Copiar link da aula"
                                                onClick={() => handleCopyLessonUrl(lesson.id)}
                                              >
                                                {copiedId === lesson.id ? (
                                                  <Check className="h-3 w-3 text-green-600" />
                                                ) : (
                                                  <Copy className="h-3 w-3" />
                                                )}
                                              </Button>
                                              <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7"
                                                onClick={() => handleEditLesson(module.id, lesson)}
                                              >
                                                <Edit className="h-3 w-3" />
                                              </Button>
                                              <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7 text-destructive"
                                                onClick={() => setDeleteTarget({
                                                  type: "lesson",
                                                  id: lesson.id,
                                                  name: lesson.title,
                                                  parentId: module.id,
                                                })}
                                              >
                                                <Trash2 className="h-3 w-3" />
                                              </Button>
                                            </div>
                                          </div>
                                        )}
                                      </SortableItem>
                                    ))}
                                  </SortableContext>

                                  <SortableContext
                                    items={module.submodules.map(submodule => submodule.id)}
                                    strategy={verticalListSortingStrategy}
                                  >
                                    {module.submodules.map((submodule) => (
                                      <SortableItem
                                        key={submodule.id}
                                        id={submodule.id}
                                        data={{
                                          type: "submodule",
                                          moduleId: module.id,
                                          submodule,
                                        }}
                                      >
                                        {({ setNodeRef, style, attributes, listeners }) => (
                                          <SubmoduleDropZone moduleId={module.id} submoduleId={submodule.id}>
                                            <div
                                              ref={setNodeRef}
                                              style={style}
                                              className="rounded-lg border border-border/50 overflow-hidden"
                                            >
                                              <div className="flex items-center gap-3 p-3 bg-muted/30">
                                                <button
                                                  type="button"
                                                  className="flex items-center justify-center h-6 w-6 cursor-grab shrink-0"
                                                  {...attributes}
                                                  {...listeners}
                                                >
                                                  <GripVertical className="h-4 w-4 text-muted-foreground" />
                                                </button>
                                                <button
                                                  onClick={() => toggleSubmodule(submodule.id)}
                                                  className="shrink-0"
                                                >
                                                  {expandedSubmodules.includes(submodule.id) ? (
                                                    <ChevronDown className="h-4 w-4" />
                                                  ) : (
                                                    <ChevronRight className="h-4 w-4" />
                                                  )}
                                                </button>
                                                <FolderOpen className="h-4 w-4 text-secondary shrink-0" />
                                                <div className="flex-1 min-w-0">
                                                  <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="text-sm font-medium truncate">
                                                      {submodule.title}
                                                    </span>
                                                    {!submodule.isPublished && (
                                                      <EyeOff className="h-3 w-3 text-muted-foreground shrink-0" />
                                                    )}
                                                    {submodule.releaseType !== "released" && (
                                                      <Badge variant="outline" className="shrink-0 gap-1 text-xs">
                                                        <Lock className="h-2 w-2" />
                                                        {getReleaseLabel(submodule)}
                                                      </Badge>
                                                    )}
                                                  </div>
                                                  <p className="text-xs text-muted-foreground">
                                                    {submodule.lessons.length} aula{submodule.lessons.length !== 1 ? "s" : ""}
                                                  </p>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                  <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-7 w-7"
                                                    onClick={() => handleAddLesson(module.id, submodule.id)}
                                                  >
                                                    <Plus className="h-3 w-3" />
                                                  </Button>
                                                  <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                      <Button variant="ghost" size="icon" className="h-7 w-7">
                                                        <MoreVertical className="h-3 w-3" />
                                                      </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                      <DropdownMenuItem onClick={() => handleEditSubmodule(module.id, submodule)}>
                                                        <Edit className="h-4 w-4 mr-2" />
                                                        Editar Sub-Módulo
                                                      </DropdownMenuItem>
                                                      <DropdownMenuItem onClick={() => handleCopySubmoduleUrl(submodule.id, module.id)}>
                                                        {copiedId === submodule.id ? (
                                                          <Check className="h-4 w-4 mr-2 text-green-600" />
                                                        ) : (
                                                          <Copy className="h-4 w-4 mr-2" />
                                                        )}
                                                        Copiar Link
                                                      </DropdownMenuItem>
                                                      <DropdownMenuItem onClick={() => void handleConvertSubmoduleToModule(submodule.id)}>
                                                        <Layers className="h-4 w-4 mr-2" />
                                                        Converter em Módulo
                                                      </DropdownMenuItem>
                                                      <DropdownMenuSeparator />
                                                      <DropdownMenuItem
                                                        className="text-destructive"
                                                        onClick={() => setDeleteTarget({
                                                          type: "submodule",
                                                          id: submodule.id,
                                                          name: submodule.title,
                                                          parentId: module.id,
                                                        })}
                                                      >
                                                        <Trash2 className="h-4 w-4 mr-2" />
                                                        Excluir Sub-Módulo
                                                      </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                  </DropdownMenu>
                                                </div>
                                              </div>

                                              <AnimatePresence>
                                                {expandedSubmodules.includes(submodule.id) && (
                                                  <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: "auto", opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    transition={{ duration: 0.2 }}
                                                    className="overflow-hidden"
                                                  >
                                                    <div className="p-3 pl-10 space-y-2">
                                                      {submodule.lessons.length === 0 ? (
                                                        <div className="text-center py-4 text-muted-foreground text-sm border-2 border-dashed border-border rounded-lg">
                                                          Arraste aulas aqui ou clique em + para adicionar
                                                        </div>
                                                      ) : (
                                                        <SortableContext
                                                          items={submodule.lessons.map(lesson => lesson.id)}
                                                          strategy={verticalListSortingStrategy}
                                                        >
                                                          {submodule.lessons.map((lesson) => (
                                                            <SortableItem
                                                              key={lesson.id}
                                                              id={lesson.id}
                                                              data={{
                                                                type: "lesson",
                                                                moduleId: module.id,
                                                                parentType: "submodule",
                                                                parentId: submodule.id,
                                                                submoduleId: submodule.id,
                                                                lesson,
                                                              }}
                                                            >
                                                              {({ setNodeRef, style, attributes, listeners }) => (
                                                                <div
                                                                  ref={setNodeRef}
                                                                  style={style}
                                                                  className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                                                                >
                                                                  <button
                                                                    type="button"
                                                                    className="flex items-center justify-center h-6 w-6 cursor-grab shrink-0"
                                                                    {...attributes}
                                                                    {...listeners}
                                                                  >
                                                                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                                                                  </button>
                                                                  <FileText className="h-4 w-4 text-primary shrink-0" />
                                                                  <div className="flex-1 min-w-0">
                                                                    <span className="text-sm truncate block">
                                                                      {lesson.title}
                                                                    </span>
                                                                  </div>
                                                                  {!lesson.isPublished && (
                                                                    <EyeOff className="h-3 w-3 text-muted-foreground shrink-0" />
                                                                  )}
                                                                  <div className="flex items-center gap-1 shrink-0">
                                                                    <Button
                                                                      variant="ghost"
                                                                      size="icon"
                                                                      className="h-7 w-7"
                                                                      title="Copiar link da aula"
                                                                      onClick={() => handleCopyLessonUrl(lesson.id)}
                                                                    >
                                                                      {copiedId === lesson.id ? (
                                                                        <Check className="h-3 w-3 text-green-600" />
                                                                      ) : (
                                                                        <Copy className="h-3 w-3" />
                                                                      )}
                                                                    </Button>
                                                                    <Button
                                                                      variant="ghost"
                                                                      size="icon"
                                                                      className="h-7 w-7"
                                                                      onClick={() =>
                                                                        handleEditLesson(module.id, lesson, submodule.id)
                                                                      }
                                                                    >
                                                                      <Edit className="h-3 w-3" />
                                                                    </Button>
                                                                    <Button
                                                                      variant="ghost"
                                                                      size="icon"
                                                                      className="h-7 w-7 text-destructive"
                                                                      onClick={() => setDeleteTarget({
                                                                        type: "lesson",
                                                                        id: lesson.id,
                                                                        name: lesson.title,
                                                                        parentId: submodule.id,
                                                                        grandParentId: module.id,
                                                                      })}
                                                                    >
                                                                      <Trash2 className="h-3 w-3" />
                                                                    </Button>
                                                                  </div>
                                                                </div>
                                                              )}
                                                            </SortableItem>
                                                          ))}
                                                        </SortableContext>
                                                      )}
                                                    </div>
                                                  </motion.div>
                                                )}
                                              </AnimatePresence>
                                            </div>
                                          </SubmoduleDropZone>
                                        )}
                                      </SortableItem>
                                    ))}
                                  </SortableContext>

                                  {module.lessons.length === 0 && module.submodules.length === 0 && (
                                    <div className="text-center py-6 text-muted-foreground text-sm">
                                      <p>Módulo vazio</p>
                                      <div className="flex items-center justify-center gap-2 mt-2">
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => handleAddLesson(module.id)}
                                        >
                                          <FileText className="h-3 w-3 mr-1" />
                                          Aula
                                        </Button>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => handleAddSubmodule(module.id)}
                                        >
                                          <FolderOpen className="h-3 w-3 mr-1" />
                                          Sub-Módulo
                                        </Button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                          {activeData?.type === "module" && activeData.module.id !== module.id && (
                            <ConvertToSubmoduleDropZone targetModuleId={module.id} />
                          )}
                        </div>
                      </ModuleDropZone>
                    )}
                  </SortableItem>
                ))}
              </SortableContext>
              <DragOverlay>
                {renderDragOverlay()}
              </DragOverlay>
            </DndContext>
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      <ModuleModal
        open={moduleModalOpen}
        onOpenChange={setModuleModalOpen}
        module={editingModule}
        onSave={handleSaveModule}
      />

      <SubmoduleModal
        open={submoduleModalOpen}
        onOpenChange={setSubmoduleModalOpen}
        submodule={editingSubmodule}
        onSave={handleSaveSubmodule}
      />

      <LessonModal
        open={lessonModalOpen}
        onOpenChange={setLessonModalOpen}
        lesson={editingLesson}
        onSave={handleSaveLesson}
        productId={productId}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{deleteTarget?.name}"?
              {deleteTarget?.type === "module" && " Todos os sub-módulos e aulas serão removidos."}
              {deleteTarget?.type === "submodule" && " Todas as aulas serão removidas."}
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type SortableItemRenderProps = {
  setNodeRef: (element: HTMLElement | null) => void;
  style: CSSProperties;
  attributes: Record<string, any>;
  listeners: Record<string, any>;
  isDragging: boolean;
};

type SortableItemProps = {
  id: string;
  data?: SortableData;
  children: (props: SortableItemRenderProps) => JSX.Element;
};

function SortableItem({ id, data, children }: SortableItemProps) {
  const {
    setNodeRef,
    transform,
    transition,
    isDragging,
    attributes,
    listeners,
  } = useSortable({ id, data });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return children({
    setNodeRef,
    style,
    attributes,
    listeners,
    isDragging,
  });
}

type ModuleDropZoneProps = {
  moduleId: string;
  children: ReactNode;
};

function ConvertToSubmoduleDropZone({ targetModuleId }: { targetModuleId: string }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `convert-submodule-zone-${targetModuleId}`,
    data: { type: "convert-submodule-zone", targetModuleId } as SortableData,
  });
  return (
    <div
      ref={setNodeRef}
      className={`mx-4 mb-3 flex items-center justify-center gap-2 rounded-lg border-2 border-dashed py-2 text-xs transition-colors ${
        isOver
          ? "border-primary bg-primary/10 text-primary"
          : "border-border text-muted-foreground"
      }`}
    >
      <FolderOpen className="h-3.5 w-3.5" />
      Soltar aqui para virar sub-módulo
    </div>
  );
}

function ModuleDropZone({ moduleId, children }: ModuleDropZoneProps) {
  const { setNodeRef } = useDroppable({
    id: `module-drop-${moduleId}`,
    data: {
      type: "module-container",
      moduleId,
    } as SortableData,
  });

  return (
    <div ref={setNodeRef}>
      {children}
    </div>
  );
}

type SubmoduleDropZoneProps = {
  moduleId: string;
  submoduleId: string;
  children: ReactNode;
};

function SubmoduleDropZone({ moduleId, submoduleId, children }: SubmoduleDropZoneProps) {
  const { setNodeRef } = useDroppable({
    id: `submodule-drop-${submoduleId}`,
    data: {
      type: "submodule-container",
      moduleId,
      submoduleId,
    } as SortableData,
  });

  return (
    <div ref={setNodeRef}>
      {children}
    </div>
  );
}
