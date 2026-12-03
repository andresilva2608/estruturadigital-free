import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { productsApi } from "@/lib/api/products";
import { lessonsApi, CreateLessonData, UpdateLessonData } from "@/lib/api/lessons";
import type { Module, Submodule, ContentBlock } from "@/lib/types";
import { toast } from "sonner";

// Keys for cache management
const contentKeys = {
  modules: (productId: string) => ["modules", productId] as const,
  module: (moduleId: string) => ["module", moduleId] as const,
  submodules: (moduleId: string) => ["submodules", moduleId] as const,
  lesson: (lessonId: string) => ["lesson", lessonId] as const,
};

// ========== Modules ==========

export function useModules(productId: string) {
  return useQuery({
    queryKey: contentKeys.modules(productId),
    queryFn: () => productsApi.getModules(productId),
    enabled: !!productId,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useModule(moduleId: string) {
  return useQuery({
    queryKey: contentKeys.module(moduleId),
    queryFn: () => lessonsApi.getModuleById(moduleId),
    enabled: !!moduleId,
  });
}

export function useCreateModule(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (moduleData: Partial<Module>) => 
      productsApi.createModule(productId, moduleData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      toast.success("Módulo criado com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao criar módulo");
    },
  });
}

export function useUpdateModule(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ moduleId, data }: { moduleId: string; data: Partial<Module> }) => 
      productsApi.updateModule(productId, moduleId, data),
    onSuccess: (_, { moduleId }) => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      queryClient.invalidateQueries({ queryKey: contentKeys.module(moduleId) });
      toast.success("Módulo atualizado!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao atualizar módulo");
    },
  });
}

export function useDeleteModule(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (moduleId: string) => 
      productsApi.deleteModule(productId, moduleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      // Invalidate student cache to ensure they see updated content
      queryClient.invalidateQueries({ queryKey: ['student', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Módulo removido!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao remover módulo");
    },
  });
}

// ========== Submodules ==========

export function useSubmodules(moduleId: string) {
  return useQuery({
    queryKey: contentKeys.submodules(moduleId),
    queryFn: () => lessonsApi.getSubmodules(moduleId),
    enabled: !!moduleId,
  });
}

export function useCreateSubmodule(moduleId: string, productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (submoduleData: Partial<Submodule>) => 
      lessonsApi.createSubmodule(moduleId, submoduleData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.submodules(moduleId) });
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      toast.success("Sub-módulo criado com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao criar sub-módulo");
    },
  });
}

export function useUpdateSubmodule(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ submoduleId, data }: { submoduleId: string; data: Partial<Submodule> }) => 
      lessonsApi.updateSubmodule(submoduleId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      toast.success("Sub-módulo atualizado!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao atualizar sub-módulo");
    },
  });
}

export function useDeleteSubmodule(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (submoduleId: string) => 
      lessonsApi.deleteSubmodule(submoduleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      // Invalidate student cache to ensure they see updated content
      queryClient.invalidateQueries({ queryKey: ['student', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Sub-módulo removido!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao remover sub-módulo");
    },
  });
}

// ========== Lessons ==========

export function useLesson(lessonId: string) {
  return useQuery({
    queryKey: contentKeys.lesson(lessonId),
    queryFn: () => lessonsApi.getById(lessonId),
    enabled: !!lessonId,
  });
}

export function useCreateLesson(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (lessonData: CreateLessonData) => 
      lessonsApi.create(lessonData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      toast.success("Aula criada com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao criar aula");
    },
  });
}

export function useUpdateLesson(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lessonId, data }: { lessonId: string; data: UpdateLessonData }) => 
      lessonsApi.update(lessonId, data),
    onSuccess: (_, { lessonId }) => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      queryClient.invalidateQueries({ queryKey: contentKeys.lesson(lessonId) });
      toast.success("Aula atualizada!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao atualizar aula");
    },
  });
}

export function useDeleteLesson(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (lessonId: string) => 
      lessonsApi.delete(lessonId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      // Invalidate student cache to ensure they see updated content
      queryClient.invalidateQueries({ queryKey: ['student', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Aula removida!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao remover aula");
    },
  });
}

export function useUpdateLessonBlocks(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lessonId, blocks }: { lessonId: string; blocks: ContentBlock[] }) => 
      lessonsApi.updateBlocks(lessonId, blocks),
    onSuccess: (_, { lessonId }) => {
      queryClient.invalidateQueries({ queryKey: contentKeys.lesson(lessonId) });
      toast.success("Blocos de conteúdo atualizados!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao atualizar blocos");
    },
  });
}

export function useReorderModules(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (moduleIds: string[]) => 
      productsApi.reorderModules(productId, moduleIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Ordem dos módulos atualizada!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao reordenar módulos");
    },
  });
}

export function useReorderSubmodules(moduleId: string, productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (submoduleIds: string[]) => 
      lessonsApi.reorderSubmodules(moduleId, submoduleIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Ordem dos sub-módulos atualizada!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao reordenar sub-módulos");
    },
  });
}

export function useReorderLessons(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ moduleId, lessonIds }: { moduleId: string; lessonIds: string[] }) => 
      lessonsApi.reorderModuleLessons(moduleId, lessonIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Ordem das aulas atualizada!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao reordenar aulas");
    },
  });
}

export function useReorderSubmoduleLessons(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ submoduleId, lessonIds }: { submoduleId: string; lessonIds: string[] }) => 
      lessonsApi.reorderSubmoduleLessons(submoduleId, lessonIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Ordem das aulas atualizada!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao reordenar aulas");
    },
  });
}

export function useMoveLesson(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lessonId, targetModuleId, targetSubmoduleId, order }: { lessonId: string; targetModuleId: string; targetSubmoduleId?: string; order?: number }) => 
      lessonsApi.moveLesson(lessonId, targetModuleId, targetSubmoduleId, order),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Aula movida com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao mover aula");
    },
  });
}

export function useConvertModuleToSubmodule(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ moduleId, targetModuleId, order }: { moduleId: string; targetModuleId: string; order?: number }) => 
      productsApi.convertModuleToSubmodule(productId, moduleId, targetModuleId, order),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Módulo convertido para sub-módulo!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao converter módulo");
    },
  });
}

export function useConvertSubmoduleToModule(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ submoduleId, order }: { submoduleId: string; order?: number }) => 
      lessonsApi.convertSubmoduleToModule(submoduleId, productId, order),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contentKeys.modules(productId) });
      queryClient.invalidateQueries({ queryKey: ['student', 'product', productId] });
      toast.success("Sub-módulo convertido para módulo!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao converter sub-módulo");
    },
  });
}
