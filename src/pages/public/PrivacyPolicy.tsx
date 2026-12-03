import React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

const PrivacyPolicy = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <Button 
          variant="ghost" 
          onClick={() => navigate(-1)} 
          className="mb-6 hover:bg-transparent hover:text-primary p-0"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        
        <Card className="p-8 shadow-sm bg-white">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Política de Privacidade</h1>
          
          <div className="prose prose-slate max-w-none space-y-6 text-gray-600">
            <p className="text-sm text-gray-500">Última atualização: {new Date().toLocaleDateString('pt-BR')}</p>

            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-3">1. Introdução</h2>
              <p>
                A Estrutura Digital ("nós", "nosso" ou "plataforma") respeita a sua privacidade e está comprometida em proteger os dados pessoais que você compartilha conosco. Esta Política de Privacidade descreve como coletamos, usamos e protegemos suas informações ao utilizar nossos serviços, site e aplicativos móveis (coletivamente, os "Serviços").
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-3">2. Informações que Coletamos</h2>
              <p>Coletamos diferentes tipos de informações para fornecer e melhorar nossos serviços:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li><strong>Informações Pessoais:</strong> Nome, endereço de e-mail, número de telefone e outras informações de contato que você fornece ao criar uma conta.</li>
                <li><strong>Dados de Uso:</strong> Informações sobre como você acessa e usa os Serviços, incluindo seu endereço IP, tipo de navegador, páginas visitadas e horários de acesso.</li>
                <li><strong>Cookies e Rastreamento:</strong> Utilizamos cookies e tecnologias semelhantes para rastrear a atividade em nossos serviços e manter certas informações.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-3">3. Como Usamos Suas Informações</h2>
              <p>Utilizamos os dados coletados para diversas finalidades:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li>Fornecer e manter nossos Serviços;</li>
                <li>Notificá-lo sobre alterações em nossos Serviços;</li>
                <li>Permitir que você participe de recursos interativos quando optar por fazê-lo;</li>
                <li>Fornecer suporte ao cliente;</li>
                <li>Monitorar o uso dos Serviços para detectar, prevenir e resolver problemas técnicos.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-3">4. Compartilhamento de Dados</h2>
              <p>
                Não vendemos suas informações pessoais. Podemos compartilhar seus dados com prestadores de serviços terceirizados que nos ajudam a operar nosso negócio (como processamento de pagamentos e hospedagem de servidores), desde que esses terceiros concordem em manter a confidencialidade dessas informações.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-3">5. Segurança de Dados</h2>
              <p>
                A segurança dos seus dados é importante para nós, mas lembre-se de que nenhum método de transmissão pela Internet ou método de armazenamento eletrônico é 100% seguro. Embora nos esforcemos para usar meios comercialmente aceitáveis para proteger suas informações pessoais, não podemos garantir sua segurança absoluta.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-3">6. Seus Direitos</h2>
              <p>
                Você tem o direito de acessar, corrigir ou excluir suas informações pessoais. Se desejar exercer esses direitos, entre em contato conosco através dos canais de suporte fornecidos na plataforma.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-3">7. Alterações nesta Política</h2>
              <p>
                Podemos atualizar nossa Política de Privacidade periodicamente. Notificaremos você sobre quaisquer alterações publicando a nova Política de Privacidade nesta página. Recomendamos que você revise esta Política de Privacidade periodicamente para quaisquer alterações.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-3">8. Contato</h2>
              <p>
                Se você tiver dúvidas sobre esta Política de Privacidade, entre em contato conosco pelo e-mail: suporte@example.invalid
              </p>
            </section>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
