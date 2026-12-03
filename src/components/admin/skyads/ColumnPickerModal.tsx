import { useState, useMemo } from "react";
import { X, Search, GripVertical, Save, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export interface ColumnDef {
  key: string;
  label: string;
  category?: string;
  description?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  allColumns: ColumnDef[];
  selectedColumns: string[];
  onSave: (columns: string[]) => void;
  levelLabel?: string;
  savedViews?: { id: string; name: string; columns: string[] }[];
  onSaveView?: (name: string, columns: string[]) => void;
  onDeleteView?: (id: string) => void;
}

function SortableColumnItem({ col, onRemove }: { col: ColumnDef; onRemove: (key: string) => void }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: col.key });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 rounded-md px-3 py-2 bg-primary/10 text-sm"
    >
      <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing">
        <GripVertical className="h-3 w-3 text-muted-foreground" />
      </button>
      <span className="flex-1">{col.label}</span>
      <button
        onClick={() => onRemove(col.key)}
        className="text-muted-foreground hover:text-destructive"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

export function ColumnPickerModal({
  open,
  onOpenChange,
  allColumns,
  selectedColumns,
  onSave,
  levelLabel = "Campanha",
  savedViews,
  onSaveView,
  onDeleteView,
}: Props) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>(selectedColumns);
  const [viewName, setViewName] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const filtered = useMemo(
    () =>
      allColumns.filter(
        (c) =>
          c.label.toLowerCase().includes(search.toLowerCase()) ||
          c.key.toLowerCase().includes(search.toLowerCase())
      ),
    [allColumns, search]
  );

  const toggle = (key: string) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const removeFromSelected = (key: string) => {
    setSelected((prev) => prev.filter((k) => k !== key));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setSelected((prev) => {
        const oldIndex = prev.indexOf(active.id as string);
        const newIndex = prev.indexOf(over.id as string);
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  };

  const handleSave = () => {
    onSave(selected);
    onOpenChange(false);
  };

  const handleCancel = () => {
    setSelected(selectedColumns);
    onOpenChange(false);
  };

  const handleSaveView = () => {
    if (viewName.trim() && onSaveView) {
      onSaveView(viewName.trim(), selected);
      setViewName("");
    }
  };

  const handleLoadView = (columns: string[]) => {
    setSelected(columns);
  };

  const selectedDefs = selected
    .map((key) => allColumns.find((c) => c.key === key))
    .filter(Boolean) as ColumnDef[];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Personalize as colunas</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Escolha como você quer visualizar as colunas na tabela. Arraste para reordenar.
          </p>
        </DialogHeader>

        {/* Saved Views */}
        {savedViews && savedViews.length > 0 && (
          <div className="flex flex-wrap gap-2 pb-2 border-b border-border">
            {savedViews.map((view) => (
              <div key={view.id} className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs h-7"
                  onClick={() => handleLoadView(view.columns)}
                >
                  {view.name}
                </Button>
                {onDeleteView && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => onDeleteView(view.id)}
                  >
                    <Trash2 className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 min-h-[400px]">
          {/* Left: Available columns */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por coluna"
                className="pl-10"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <ScrollArea className="h-[380px] pr-2">
              <div className="space-y-1">
                {filtered.map((col) => (
                  <label
                    key={col.key}
                    className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-muted/50 cursor-pointer text-sm"
                  >
                    <Checkbox
                      checked={selected.includes(col.key)}
                      onCheckedChange={() => toggle(col.key)}
                    />
                    <span>{col.label}</span>
                  </label>
                ))}
              </div>
            </ScrollArea>
          </div>

          {/* Right: Selected columns (ordered, draggable) */}
          <div className="space-y-3">
            <div className="px-1 flex items-center justify-between">
              <Badge variant="outline" className="text-xs">
                {levelLabel}
              </Badge>
              <span className="text-xs text-muted-foreground">{selected.length} colunas</span>
            </div>
            <ScrollArea className="h-[380px] pr-2">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={selected} strategy={verticalListSortingStrategy}>
                  <div className="space-y-1">
                    {selectedDefs.map((col) => (
                      <SortableColumnItem
                        key={col.key}
                        col={col}
                        onRemove={removeFromSelected}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </ScrollArea>
          </div>
        </div>

        {/* Save as view */}
        {onSaveView && (
          <div className="flex gap-2 pt-2 border-t border-border">
            <Input
              placeholder="Nome da view..."
              className="flex-1"
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
            />
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={handleSaveView}
              disabled={!viewName.trim()}
            >
              <Save className="h-3 w-3" /> Salvar View
            </Button>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            Cancelar
          </Button>
          <Button onClick={handleSave}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}