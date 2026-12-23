import { Link } from "react-router-dom"
import "./Legal.css"

function Terms() {
  return (
    <main className="legal-page">
      <article className="legal-container">
        <Link className="legal-back" to="/">
          ← Voltar para o Dengue Tracker
        </Link>
        <h1>Termos de Uso</h1>
        <p className="legal-updated">Última atualização: 23 de dezembro de 2026</p>

        <p>
          Ao usar o <strong>Dengue Tracker</strong>, você concorda com estes
          termos. Se não concordar, não utilize a plataforma.
        </p>

        <h2>1. O serviço</h2>
        <p>
          O Dengue Tracker é uma plataforma colaborativa e gratuita para
          reportar e visualizar focos do mosquito <em>Aedes aegypti</em>, com
          finalidade de saúde pública e colaboração comunitária. É um projeto
          independente, sem vínculo oficial com órgãos públicos de saúde.
        </p>

        <h2>2. Conta do usuário</h2>
        <ul>
          <li>Você é responsável pela veracidade dos dados de cadastro e pela
            guarda da sua senha.</li>
          <li>Uma conta é pessoal e intransferível.</li>
          <li>Você pode excluir a sua conta a qualquer momento; a exclusão
            remove os seus dados e focos reportados.</li>
        </ul>

        <h2>3. Conteúdo reportado</h2>
        <ul>
          <li>Reporte apenas focos reais, com localização e descrição
            verdadeiras.</li>
          <li>Não envie fotos com pessoas identificáveis, documentos ou
            conteúdo ofensivo, ilegal ou que viole direitos de terceiros.</li>
          <li>Ao reportar, você autoriza a exibição do foco (localização,
            descrição e foto) para os demais usuários da plataforma.</li>
          <li>Conteúdo falso ou abusivo pode ser removido, e contas
            reincidentes podem ser suspensas.</li>
        </ul>

        <h2>4. Uso aceitável</h2>
        <p>
          É proibido tentar acessar contas alheias, explorar vulnerabilidades,
          sobrecarregar o serviço, coletar dados de outros usuários de forma
          automatizada ou usar a plataforma para fins ilícitos.
        </p>

        <h2>5. Privacidade</h2>
        <p>
          O tratamento de dados pessoais segue a nossa{" "}
          <Link to="/privacidade">Política de Privacidade</Link>, elaborada
          conforme a LGPD (Lei nº 13.709/2018).
        </p>

        <h2>6. Disponibilidade e limitações</h2>
        <p>
          O serviço é oferecido "como está", sem garantia de disponibilidade
          contínua. Os dados exibidos são reportados pela comunidade e podem
          conter imprecisões; eles não substituem a atuação dos agentes
          oficiais de saúde. Em caso de sintomas de dengue, procure uma
          unidade de saúde.
        </p>

        <h2>7. Alterações</h2>
        <p>
          Estes termos podem ser atualizados; a versão vigente estará sempre
          nesta página, com a data da última atualização.
        </p>

        <h2>8. Contato</h2>
        <p>
          Dúvidas sobre estes termos:{" "}
          <a href="mailto:mateusoliveiranunes2@gmail.com">
            mateusoliveiranunes2@gmail.com
          </a>
          .
        </p>

        <nav className="legal-footer">
          <Link to="/privacidade">Política de Privacidade</Link>
          <Link to="/">Página inicial</Link>
        </nav>
      </article>
    </main>
  )
}

export default Terms
