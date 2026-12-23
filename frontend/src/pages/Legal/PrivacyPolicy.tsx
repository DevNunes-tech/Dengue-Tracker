import { Link } from "react-router-dom"
import "./Legal.css"

function PrivacyPolicy() {
  return (
    <main className="legal-page">
      <article className="legal-container">
        <Link className="legal-back" to="/">
          ← Voltar para o Dengue Tracker
        </Link>
        <h1>Política de Privacidade</h1>
        <p className="legal-updated">Última atualização: 23 de dezembro de 2026</p>

        <p>
          O <strong>Dengue Tracker</strong> é uma plataforma colaborativa de
          monitoramento de focos do mosquito <em>Aedes aegypti</em>. Esta
          política explica, em linguagem simples, quais dados pessoais
          coletamos, para que usamos e quais são os seus direitos, conforme a
          Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018).
        </p>

        <h2>1. Quais dados coletamos</h2>
        <ul>
          <li>
            <strong>Dados de cadastro:</strong> nome, e-mail e CPF (no cadastro
            tradicional). A senha nunca é armazenada em texto puro — guardamos
            apenas o hash criptográfico (bcrypt).
          </li>
          <li>
            <strong>Login social (Google/Facebook):</strong> nome, e-mail e o
            identificador da conta no provedor. Não recebemos a sua senha
            dessas plataformas.
          </li>
          <li>
            <strong>Dados dos focos reportados:</strong> localização
            (latitude/longitude), endereço, bairro, descrição, nível de risco
            e foto opcional do local.
          </li>
          <li>
            <strong>Dados técnicos:</strong> registros de acesso (IP, data e
            hora) gerados pelos servidores, usados para segurança e diagnóstico.
          </li>
        </ul>

        <h2>2. Para que usamos os dados</h2>
        <ul>
          <li>Criar e autenticar a sua conta (execução do serviço).</li>
          <li>
            Exibir os focos reportados no mapa e nas estatísticas, para fins
            de saúde pública e colaboração comunitária.
          </li>
          <li>
            Enviar e-mails transacionais: verificação de conta e recuperação
            de senha.
          </li>
          <li>Prevenir abusos, fraudes e acessos não autorizados.</li>
        </ul>
        <p>
          <strong>Não vendemos dados pessoais</strong> e não usamos os seus
          dados para publicidade.
        </p>

        <h2>3. Bases legais (LGPD)</h2>
        <p>
          Tratamos dados com base no seu <strong>consentimento</strong> (ao se
          cadastrar e ao reportar um foco), na{" "}
          <strong>execução do serviço</strong> que você solicitou e no{" "}
          <strong>legítimo interesse</strong> de segurança da plataforma.
        </p>

        <h2>4. Compartilhamento e operadores</h2>
        <p>
          Para funcionar, o Dengue Tracker usa serviços de infraestrutura que
          processam dados em nosso nome: hospedagem do site (Vercel),
          hospedagem da API (Render), banco de dados (Neon/PostgreSQL),
          armazenamento de fotos (Cloudinary) e envio de e-mail (Gmail). Os focos
          reportados (localização, descrição e foto) são visíveis para os
          demais usuários cadastrados, pois essa é a finalidade colaborativa
          da plataforma.
        </p>

        <h2>5. Cookies e armazenamento local</h2>
        <p>
          Usamos apenas armazenamento local essencial no seu navegador para
          manter a sessão (token de autenticação) e registrar o seu
          consentimento com esta política. Não usamos cookies de rastreamento
          ou publicidade.
        </p>

        <h2>6. Segurança</h2>
        <ul>
          <li>Senhas com hash bcrypt; tokens de verificação e códigos de
            recuperação gravados apenas como hash.</li>
          <li>Comunicação criptografada (HTTPS) em todo o serviço.</li>
          <li>Limite de requisições (rate limiting) contra abusos.</li>
          <li>Segredos e credenciais fora do código-fonte.</li>
        </ul>

        <h2>7. Seus direitos</h2>
        <p>
          Conforme a LGPD, você pode solicitar a qualquer momento: confirmação
          do tratamento, acesso, correção, anonimização, portabilidade e
          eliminação dos seus dados, além de revogar o consentimento. Você
          também pode excluir a sua conta e todos os seus dados diretamente
          na plataforma.
        </p>

        <h2>8. Retenção</h2>
        <p>
          Mantemos os dados enquanto a sua conta existir. Ao excluir a conta,
          os seus dados pessoais e focos reportados são removidos dos nossos
          sistemas, ressalvadas obrigações legais de guarda.
        </p>

        <h2>9. Contato</h2>
        <p>
          Para exercer seus direitos ou tirar dúvidas sobre privacidade,
          escreva para{" "}
          <a href="mailto:mateusoliveiranunes2@gmail.com">
            mateusoliveiranunes2@gmail.com
          </a>
          .
        </p>

        <h2>10. Alterações desta política</h2>
        <p>
          Se esta política mudar, a nova versão será publicada nesta página
          com a data de atualização. Mudanças relevantes serão comunicadas na
          plataforma.
        </p>

        <nav className="legal-footer">
          <Link to="/termos">Termos de Uso</Link>
          <Link to="/">Página inicial</Link>
        </nav>
      </article>
    </main>
  )
}

export default PrivacyPolicy
