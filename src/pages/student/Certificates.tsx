import { motion } from "framer-motion";
import {
  Award,
  Download,
  Lock,
  CheckCircle,
  Calendar,
  ExternalLink,
  Share2,
  Loader2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useStudentCertificates, useDownloadCertificate } from "@/hooks/useStudent";
import type { Certificate } from "@/lib/types";

interface CertificateWithProgress extends Certificate {
  productName?: string;
  productThumbnail?: string;
  isUnlocked?: boolean;
  progress?: number;
  requiredProgress?: number;
}

function CertificateCard({ certificate, index, onDownload, isDownloading }: { 
  certificate: CertificateWithProgress; 
  index: number;
  onDownload: () => void;
  isDownloading: boolean;
}) {
  const isUnlocked = certificate.isUnlocked !== false && certificate.pdfUrl;
  const progress = certificate.progress ?? 100;
  const productName = certificate.productName || "Curso";
  const productThumbnail = certificate.productThumbnail || 
    "/placeholder-thumbnail.svg";

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.origin + `/certificate/${certificate.validationCode}`);
    toast.success("Link copiado para a área de transferência!");
  };

  const handleView = () => {
    if (certificate.pdfUrl) {
      window.open(certificate.pdfUrl, '_blank');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
    >
      <Card className={`border-border bg-card overflow-hidden ${isUnlocked ? "" : "opacity-75"}`}>
        <div className="relative h-40">
          <img
            src={productThumbnail}
            alt={productName}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
          
          {/* Status Badge */}
          <div className="absolute top-3 right-3">
            {isUnlocked ? (
              <Badge className="bg-success/90 text-white gap-1">
                <CheckCircle className="h-3 w-3" />
                Conquistado
              </Badge>
            ) : (
              <Badge className="bg-black/60 text-white gap-1">
                <Lock className="h-3 w-3" />
                Bloqueado
              </Badge>
            )}
          </div>

          {/* Certificate Icon */}
          <div className="absolute bottom-3 left-3 flex items-center gap-3">
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${
              isUnlocked 
                ? "bg-warning/90" 
                : "bg-muted/80"
            }`}>
              <Award className={`h-6 w-6 ${isUnlocked ? "text-white" : "text-muted-foreground"}`} />
            </div>
            <div>
              <h3 className="font-semibold text-white line-clamp-1">{productName}</h3>
              {certificate.issuedAt && (
                <div className="flex items-center gap-1 text-xs text-white/70">
                  <Calendar className="h-3 w-3" />
                  Concluído em {new Date(certificate.issuedAt).toLocaleDateString("pt-BR")}
                </div>
              )}
            </div>
          </div>
        </div>

        <CardContent className="p-4">
          {isUnlocked ? (
            <div className="flex items-center gap-2">
              <Button 
                className="flex-1 gap-2" 
                onClick={onDownload}
                disabled={isDownloading}
              >
                {isDownloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Baixar PDF
              </Button>
              <Button variant="outline" size="icon" onClick={handleShare}>
                <Share2 className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" onClick={handleView}>
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Progresso para desbloquear</span>
                <span className="font-medium">{progress}%</span>
              </div>
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-muted-foreground">
                Complete 100% do curso para desbloquear o certificado
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

function CertificatesSkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {[1, 2, 3, 4].map((i) => (
        <Card key={i} className="border-border bg-card overflow-hidden">
          <Skeleton className="h-40 w-full" />
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Skeleton className="h-10 flex-1" />
              <Skeleton className="h-10 w-10" />
              <Skeleton className="h-10 w-10" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function StudentCertificates() {
  const { data, isLoading } = useStudentCertificates();
  const downloadCertificate = useDownloadCertificate();

  const certificates: CertificateWithProgress[] = data?.data || [];
  const unlockedCount = certificates.filter(c => c.isUnlocked !== false && c.pdfUrl).length;

  const handleDownload = (id: string) => {
    downloadCertificate.mutate(id);
  };

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Award className="h-8 w-8 text-warning" />
            <h1 className="font-display text-3xl font-bold">Certificados</h1>
          </div>
          <Skeleton className="h-5 w-64" />
        </div>
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <CertificatesSkeleton />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <Award className="h-8 w-8 text-warning" />
          <h1 className="font-display text-3xl font-bold">Certificados</h1>
        </div>
        <p className="text-muted-foreground">
          Você conquistou {unlockedCount} de {certificates.length} certificados disponíveis
        </p>
      </motion.div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3 mb-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning/20">
                <Award className="h-6 w-6 text-warning" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display">{unlockedCount}</p>
                <p className="text-sm text-muted-foreground">Conquistados</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15 }}
        >
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
                <Lock className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display">{certificates.length - unlockedCount}</p>
                <p className="text-sm text-muted-foreground">Bloqueados</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/20">
                <CheckCircle className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold font-display">
                  {certificates.length > 0 ? Math.round((unlockedCount / certificates.length) * 100) : 0}%
                </p>
                <p className="text-sm text-muted-foreground">Taxa de conclusão</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Certificates Grid */}
      {certificates.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          {certificates.map((certificate, index) => (
            <CertificateCard 
              key={certificate.id} 
              certificate={certificate} 
              index={index}
              onDownload={() => handleDownload(certificate.id)}
              isDownloading={downloadCertificate.isPending}
            />
          ))}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center py-20"
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted mx-auto mb-6">
            <Award className="h-10 w-10 text-muted-foreground" />
          </div>
          <h2 className="font-display text-xl font-bold mb-2">
            Nenhum certificado disponível
          </h2>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            Complete seus cursos para desbloquear certificados de conclusão.
          </p>
        </motion.div>
      )}
    </div>
  );
}
