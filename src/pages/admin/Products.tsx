import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Search, Filter, MoreVertical, Play, Users, Clock, Star, ShoppingCart, Tag, Settings, Loader2, Package, Eye, EyeOff, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { CopyableId } from "@/components/admin/CopyableId";
import { useProducts, useDeleteProduct, useUpdateProduct } from "@/hooks/useProducts";
import { useProjects } from "@/hooks/useProjects";
import { ProductModal } from "@/components/admin/ProductModal";
import { useState, useEffect } from "react";

type ProductStatus = "draft" | "published" | "offline" | "archived";

const productStatusMeta: Record<ProductStatus, { label: string; className: string }> = {
  published: { label: "Publicado", className: "bg-success/80 text-white" },
  draft: { label: "Rascunho", className: "" },
  offline: { label: "Tirado do Ar", className: "bg-destructive/80 text-white border-transparent" },
  archived: { label: "Arquivado", className: "bg-muted text-muted-foreground" },
};

function getProductStatusMeta(status?: string) {
  return productStatusMeta[(status as ProductStatus) || "draft"] || productStatusMeta.draft;
}

export default function ProductsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectIdFromUrl = searchParams.get("projectId");

  const [searchTerm, setSearchTerm] = useState("");
  const [projectFilter, setProjectFilter] = useState(projectIdFromUrl || "all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [keepVisibleToStudents, setKeepVisibleToStudents] = useState(false);

  const deleteProduct = useDeleteProduct();
  const updateProduct = useUpdateProduct();
  
  const { data: projectsData } = useProjects();
  const { data: productsData, isLoading, error } = useProducts(
    projectFilter !== "all" ? projectFilter : undefined
  );

  // Update filter if URL param changes
  useEffect(() => {
    if (projectIdFromUrl) {
      setProjectFilter(projectIdFromUrl);
    }
  }, [projectIdFromUrl]);
  
  const products = productsData?.data || [];
  const projects = projectsData?.data || [];
  
  const formatPrice = (product: any) => {
    // Produto grátis tem prioridade sobre o preço da oferta.
    if (product.isFree === true || product.settings?.isFree === true) return "Grátis";
    const cents = (product.effectivePrice ?? product.price) as number | undefined;
    if (!cents || cents <= 0) return "Grátis";
    return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
  };

  const updateProductStatus = (id: string, status: ProductStatus) => {
    updateProduct.mutate({ id, data: { status } });
  };
  
  // Filter products
  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === "all" || product.type === typeFilter;
    return matchesSearch && matchesType;
  });
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <Package className="h-16 w-16 text-muted-foreground opacity-50" />
        <p className="text-muted-foreground">Erro ao carregar produtos. Tente novamente.</p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      </div>
    );
  }
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Produtos</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie cursos, e-books e materiais digitais
          </p>
        </div>
        <Button onClick={() => setProductModalOpen(true)} className="gap-2 bg-gradient-to-r from-primary to-secondary hover:opacity-90">
          <Plus className="h-4 w-4" />
          Novo Produto
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar produtos..."
            className="pl-10 bg-muted/50 border-transparent"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Projeto" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os projetos</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              <SelectItem value="course">Cursos</SelectItem>
              <SelectItem value="ebook">E-books</SelectItem>
              <SelectItem value="file">Arquivos</SelectItem>
              <SelectItem value="community">Comunidades</SelectItem>
              <SelectItem value="mentorship">Mentorias</SelectItem>
              <SelectItem value="app">Apps</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon">
            <Filter className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Products Grid */}
      {filteredProducts.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {filteredProducts.map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="group relative overflow-hidden rounded-xl border border-border bg-card transition-all duration-300 hover:border-primary/50 hover:shadow-xl"
            >
              {/* Thumbnail — mesmo formato 16:9 pedido no upload da capa */}
              <div className="relative aspect-video overflow-hidden">
                <img
                  src={product.thumbnail || "/placeholder-thumbnail.svg"}
                  alt={product.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                {/* Play overlay */}
                {product.type === "course" && (
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/90 shadow-lg backdrop-blur-sm">
                      <Play className="h-6 w-6 text-white ml-1" fill="white" />
                    </div>
                  </div>
                )}

                {/* Badges */}
                <div className="absolute left-3 top-3 flex gap-2">
                  {(() => {
                    const statusMeta = getProductStatusMeta(product.status);
                    return (
                      <Badge
                        variant={product.status === "published" ? "default" : "secondary"}
                        className={statusMeta.className}
                      >
                        {statusMeta.label}
                      </Badge>
                    );
                  })()}
                </div>

                {/* Menu */}
                <div className="absolute right-3 top-3">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 bg-black/30 backdrop-blur-sm hover:bg-black/50"
                      >
                        <MoreVertical className="h-4 w-4 text-white" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {product.status !== "published" && (
                        <DropdownMenuItem onClick={() => updateProductStatus(product.id, "published")}>
                          <Eye className="mr-2 h-4 w-4" />
                          Publicar
                        </DropdownMenuItem>
                      )}
                      {product.status !== "draft" && (
                        <DropdownMenuItem onClick={() => updateProductStatus(product.id, "draft")}>
                          <FileText className="mr-2 h-4 w-4" />
                          Mover para rascunho
                        </DropdownMenuItem>
                      )}
                      {product.status !== "offline" && (
                        <DropdownMenuItem onClick={() => updateProductStatus(product.id, "offline")}>
                          <EyeOff className="mr-2 h-4 w-4" />
                          Tirar do Ar
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => navigate(`/admin/products/${product.id}/config`)}>
                        <Settings className="mr-2 h-4 w-4" />
                        Configurar
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => navigate(`/admin/products/${product.id}/checkout`)}>
                        <ShoppingCart className="mr-2 h-4 w-4" />
                        Checkout
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => navigate(`/admin/products/${product.id}/offers`)}>
                        <Tag className="mr-2 h-4 w-4" />
                        Ofertas
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => navigate(`/admin/products/${product.id}/config#content`)}>
                        Ver Conteúdos
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => {
                          setKeepVisibleToStudents(false);
                          setDeleteTarget({ id: product.id, name: product.name });
                        }}
                      >
                        Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Price */}
                <div className="absolute bottom-3 right-3">
                  <span className="rounded-lg bg-black/50 px-2 py-0.5 text-xs font-bold text-white backdrop-blur-sm">
                    {formatPrice(product)}
                  </span>
                </div>
              </div>

              {/* Content */}
              <div className="p-3">
                <h3 className="mb-2 text-sm font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                  {product.name}
                </h3>
                <CopyableId id={product.id} className="mt-2" />

              {/* Stats */}
              <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  <span>{product.studentsCount || 0}</span>
                </div>
                {product.modulesCount !== undefined && (
                  <div className="flex items-center gap-1">
                    <Package className="h-3.5 w-3.5" />
                    <span>{product.modulesCount} módulos</span>
                  </div>
                )}
                {product.lessonsCount !== undefined && (
                  <div className="flex items-center gap-1">
                    <Play className="h-3.5 w-3.5" />
                    <span>{product.lessonsCount} conteúdos</span>
                  </div>
                )}
                {product.duration && (
                  <div className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{product.duration}</span>
                  </div>
                )}
                {product.rating && (
                  <div className="flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                    <span>{product.rating}</span>
                  </div>
                )}
              </div>

              {/* Completion Rate */}
              {product.completionRate !== undefined && product.completionRate !== null && (
                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      Taxa de conclusão
                    </span>
                    <span className="font-medium">{product.completionRate}%</span>
                  </div>
                  <Progress value={product.completionRate} className="h-1" />
                </div>
              )}
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <Package className="h-16 w-16 text-muted-foreground opacity-50" />
          <h3 className="text-lg font-semibold">Nenhum produto encontrado</h3>
          <p className="text-muted-foreground text-center max-w-md">
            {searchTerm || typeFilter !== "all" || projectFilter !== "all"
              ? "Tente ajustar os filtros ou termos de busca"
              : "Comece criando seu primeiro produto digital"}
          </p>
          {!searchTerm && typeFilter === "all" && projectFilter === "all" && (
            <Button className="gap-2 mt-2" onClick={() => setProductModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Criar Primeiro Produto
            </Button>
          )}
        </div>
      )}

      <ProductModal open={productModalOpen} onOpenChange={setProductModalOpen} />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget ? (
                <>Tem certeza que deseja excluir <strong>{deleteTarget.name}</strong>? Ele deixa de aparecer na sua lista.</>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="keep-visible" className="text-sm font-medium">
                Continuar exibindo para alunos
              </Label>
              <p className="text-xs text-muted-foreground">
                {keepVisibleToStudents
                  ? "Alunos já matriculados continuam vendo e acessando o produto."
                  : "O produto também some para os alunos já matriculados."}
              </p>
            </div>
            <Switch
              id="keep-visible"
              checked={keepVisibleToStudents}
              onCheckedChange={setKeepVisibleToStudents}
            />
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteTarget) {
                  deleteProduct.mutate({ id: deleteTarget.id, keepVisibleToStudents });
                  setDeleteTarget(null);
                }
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
