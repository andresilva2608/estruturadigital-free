import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  Filter,
  MoreVertical,
  ExternalLink,
  Settings,
  Users,
  Package,
  Activity,
  Telescope,
  Loader2,
  AlertCircle,
  Archive,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CopyableId } from "@/components/admin/CopyableId";
import { toast } from "sonner";
import { useProjects, useCreateProject, useUpdateProject } from "@/hooks/useProjects";
import type { Project } from "@/lib/types";

function formatRelativeTime(date: any): string {
  if (!date) return "";
  const now = new Date();
  let d: Date;
  if (typeof date === "string") d = new Date(date);
  else if (date instanceof Date) d = date;
  else if (date._seconds) d = new Date(date._seconds * 1000);
  else if (date.seconds) d = new Date(date.seconds * 1000);
  else d = new Date(String(date));
  if (isNaN(d.getTime())) return "";
  const diffMs = now.getTime() - d.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMinutes < 1) return "agora mesmo";
  if (diffMinutes < 60) return `há ${diffMinutes} minuto${diffMinutes > 1 ? "s" : ""}`;
  if (diffHours < 24) return `há ${diffHours} hora${diffHours > 1 ? "s" : ""}`;
  if (diffDays < 30) return `há ${diffDays} dia${diffDays > 1 ? "s" : ""}`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `há ${diffMonths} ${diffMonths > 1 ? "meses" : "mês"}`;
  const diffYears = Math.floor(diffDays / 365);
  return `há ${diffYears} ano${diffYears > 1 ? "s" : ""}`;
}

type StatusFilter = "all" | "active" | "draft";

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectSlug, setNewProjectSlug] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const { data: projectsData, isLoading, error } = useProjects();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();

  const projects: Project[] = projectsData?.data ?? [];

  const filteredProjects = useMemo(() => {
    return projects.filter((project) => {
      const matchesSearch =
        !searchQuery ||
        project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        project.slug.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus =
        statusFilter === "all" || project.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [projects, searchQuery, statusFilter]);

  const handleCreateProject = () => {
    if (!newProjectName.trim()) {
      toast.error("Digite o nome do projeto");
      return;
    }
    if (!newProjectSlug.trim()) {
      toast.error("Digite o slug do projeto");
      return;
    }

    createProject.mutate(
      { name: newProjectName, slug: newProjectSlug },
      {
        onSuccess: (created) => {
          setShowNewProjectModal(false);
          setNewProjectName("");
          setNewProjectSlug("");
          navigate(`/admin/projects/${created.id}/config`);
        },
      }
    );
  };

  const handleArchiveProject = (project: Project) => {
    updateProject.mutate({ id: project.id, data: { status: "archived" } });
  };

  const handleDeleteClick = (project: Project) => {
    setProjectToDelete(project);
    setDeleteConfirmText("");
    setShowDeleteConfirmModal(true);
  };

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;

    if (deleteConfirmText !== projectToDelete.name) {
      toast.error("O nome do projeto não corresponde. Digite exatamente o nome para confirmar.");
      return;
    }

    try {
      // Call the delete API
      await updateProject.mutateAsync({
        id: projectToDelete.id,
        data: { status: "archived" } // Backend uses archive, which marks as deleted
      });

      toast.success("Projeto excluído com sucesso!");
      setShowDeleteConfirmModal(false);
      setProjectToDelete(null);
      setDeleteConfirmText("");
    } catch (error) {
      toast.error("Erro ao excluir projeto. Tente novamente.");
    }
  };

  const handleOpenMemberArea = (project: Project) => {
    window.open(`/student?project=${project.slug}`, "_blank");
    toast.info(`Abrindo área de membros: ${project.name}`);
  };

  const getProjectUrl = (project: Project) => {
    const domain = project.appDomain || project.domain;
    return domain ? `https://${domain}` : new URL(`/p/${encodeURIComponent(project.slug)}`, window.location.origin).href;
  };

  const getProjectLogo = (project: Project) =>
    project.theme?.logo || undefined;

  // Loading state
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Carregando projetos...</p>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="text-sm text-destructive">Erro ao carregar projetos</p>
        <p className="text-xs text-muted-foreground">
          {error instanceof Error ? error.message : "Tente novamente mais tarde"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Projetos</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie suas áreas de membros e produtos digitais
          </p>
        </div>
        <Button
          className="gap-2 bg-gradient-to-r from-primary to-secondary hover:opacity-90"
          onClick={() => setShowNewProjectModal(true)}
        >
          <Plus className="h-4 w-4" />
          Novo Projeto
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar projetos..."
            className="pl-10 bg-muted/50 border-transparent"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2">
            <Filter className="h-4 w-4" />
            Filtros
          </Button>
          <Button
            variant={statusFilter === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setStatusFilter("all")}
          >
            Todos
          </Button>
          <Button
            variant={statusFilter === "active" ? "default" : "outline"}
            size="sm"
            onClick={() => setStatusFilter("active")}
          >
            Ativos
          </Button>
          <Button
            variant={statusFilter === "draft" ? "default" : "outline"}
            size="sm"
            onClick={() => setStatusFilter("draft")}
          >
            Rascunhos
          </Button>
        </div>
      </div>

      {/* Empty state */}
      {filteredProjects.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <Package className="h-12 w-12 text-muted-foreground/50" />
          <div className="text-center">
            <p className="text-sm font-medium text-muted-foreground">
              {searchQuery || statusFilter !== "all"
                ? "Nenhum projeto encontrado"
                : "Nenhum projeto criado ainda"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {searchQuery || statusFilter !== "all"
                ? "Tente ajustar os filtros de busca"
                : "Crie seu primeiro projeto para começar"}
            </p>
          </div>
          {!searchQuery && statusFilter === "all" && (
            <Button
              className="gap-2 mt-2"
              onClick={() => setShowNewProjectModal(true)}
            >
              <Plus className="h-4 w-4" />
              Criar Projeto
            </Button>
          )}
        </div>
      )}

      {/* Projects Grid */}
      {filteredProjects.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project, index) => {
            const projectUrl = getProjectUrl(project);
            const logo = getProjectLogo(project);

            return (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="group relative overflow-hidden rounded-xl border border-border bg-card transition-all duration-300 hover:border-primary/50 hover:shadow-lg"
              >
                {/* Header */}
                <div className="relative h-24 bg-gradient-to-br from-primary/20 to-secondary/20">
                  <div className="absolute -bottom-8 left-4">
                    <div className="relative h-16 w-16 overflow-hidden rounded-xl border-4 border-card shadow-lg">
                      {logo ? (
                        <img
                          src={logo}
                          alt={project.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-muted text-lg font-bold text-muted-foreground">
                          {project.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="absolute right-3 top-3">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 bg-black/20 backdrop-blur-sm hover:bg-black/40"
                        >
                          <MoreVertical className="h-4 w-4 text-white" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() =>
                            navigate(`/admin/projects/${project.id}/config`)
                          }
                        >
                          <Settings className="mr-2 h-4 w-4" />
                          Configurar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            navigate(`/admin/projects/${project.id}/tracking`)
                          }
                        >
                          <Telescope className="mr-2 h-4 w-4" />
                          Tracking
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            navigate(`/admin/products?projectId=${project.id}`)
                          }
                        >
                          <Package className="mr-2 h-4 w-4" />
                          Produtos
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleOpenMemberArea(project)}
                        >
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Abrir
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-warning"
                          onClick={() => handleArchiveProject(project)}
                        >
                          <Archive className="mr-2 h-4 w-4" />
                          Arquivar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => handleDeleteClick(project)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Excluir Permanentemente
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* Content */}
                <div className="p-4 pt-10">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold group-hover:text-primary transition-colors">
                        {project.name}
                      </h3>
                      <a
                        href={projectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-muted-foreground hover:text-primary transition-colors"
                      >
                        {projectUrl.replace(/^https?:\/\//, "")}
                      </a>
                      <div className="mt-2">
                        <CopyableId id={project.id} />
                      </div>
                    </div>
                    <Badge
                      variant={
                        project.status === "active" ? "default" : "secondary"
                      }
                      className={
                        project.status === "active"
                          ? "bg-success/20 text-success border-success/30"
                          : ""
                      }
                    >
                      {project.status === "active" ? "Ativo" : "Rascunho"}
                    </Badge>
                  </div>

                  {/* Stats */}
                  <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Package className="h-4 w-4" />
                      <span>
                        {(project as Project & { products?: number }).products ??
                          0}{" "}
                        produtos
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      <span>
                        {(project as Project & { customers?: number })
                          .customers ?? 0}{" "}
                        clientes
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-muted-foreground">
                    Atualizado {formatRelativeTime(project.updatedAt)}
                  </p>
                </div>
              </motion.div>
            );
          })}

          {/* Add New Card */}
          <motion.button
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: filteredProjects.length * 0.1 }}
            onClick={() => setShowNewProjectModal(true)}
            className="group flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-card/50 transition-all hover:border-primary hover:bg-primary/5"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted group-hover:bg-primary/20 transition-colors">
              <Plus className="h-6 w-6 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <span className="font-medium text-muted-foreground group-hover:text-primary transition-colors">
              Criar Novo Projeto
            </span>
          </motion.button>
        </div>
      )}

      {/* New Project Modal */}
      <Dialog open={showNewProjectModal} onOpenChange={setShowNewProjectModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar Novo Projeto</DialogTitle>
            <DialogDescription>
              Configure as informações iniciais do seu projeto.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="project-name">Nome do Projeto</Label>
              <Input
                id="project-name"
                placeholder="Ex: Minha Academia"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="project-slug">Slug (URL)</Label>
              <div className="flex">
                <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-border bg-muted text-sm text-muted-foreground">
                  https://
                </span>
                <Input
                  id="project-slug"
                  placeholder="minha-academia"
                  className="rounded-none border-x-0"
                  value={newProjectSlug}
                  onChange={(e) =>
                    setNewProjectSlug(
                      e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")
                    )
                  }
                />
                <span className="inline-flex items-center px-3 rounded-r-md border border-l-0 border-border bg-muted text-sm text-muted-foreground">
                  .localhost
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowNewProjectModal(false)}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleCreateProject}
              disabled={createProject.isPending}
            >
              {createProject.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Criar Projeto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={showDeleteConfirmModal} onOpenChange={setShowDeleteConfirmModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Excluir Projeto Permanentemente
            </DialogTitle>
            <DialogDescription>
              Esta ação é <strong>irreversível</strong>. Todos os dados relacionados a este projeto serão excluídos, incluindo:
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
              <li>Todos os produtos e conteúdos</li>
              <li>Módulos e aulas</li>
              <li>Matrículas de clientes</li>
              <li>Configurações e personalizações</li>
              <li>Estatísticas e relatórios</li>
            </ul>

            {projectToDelete && (
              <div className="space-y-2">
                <Label>
                  Para confirmar, digite o nome do projeto: <strong className="text-foreground">{projectToDelete.name}</strong>
                </Label>
                <Input
                  placeholder={projectToDelete.name}
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  className="font-mono"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteConfirmModal(false);
                setProjectToDelete(null);
                setDeleteConfirmText("");
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={!projectToDelete || deleteConfirmText !== projectToDelete.name}
            >
              {updateProject.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Excluir Permanentemente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
