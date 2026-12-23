import { Link } from "react-router-dom"
import "./Legal.css"

function DataDeletion() {
  return (
    <main className="legal-page">
      <article className="legal-container">
        <Link className="legal-back" to="/">
          ← Voltar para o Dengue Tracker
        </Link>
        <h1>Exclusão de Dados do Usuário</h1>
        <p className="legal-updated">Última atualização: 23 de dezembro de 2026</p>

        <p>
          Conforme a LGPD (Lei nº 13.709/2018), você pode excluir os seus
          dados do <strong>Dengue Tracker</strong> a qualquer momento. Há duas
          formas:
        </p>

        <h2>1. Excluir pela própria plataforma</h2>
        <ul>
          <li>Entre na sua conta em dengue-tracker.vercel.app.</li>
          <li>Acesse as configurações do seu perfil.</li>
          <li>Escolha a opção de excluir a conta e confirme.</li>
        </ul>
        <p>
          A exclusão remove a sua conta, os seus dados pessoais e todos os
          focos que você reportou, incluindo as fotos enviadas.
        </p>

        <h2>2. Solicitar por e-mail</h2>
        <p>
          Se não conseguir acessar a conta, envie um e-mail para{" "}
          <a href="mailto:mateusoliveiranunes2@gmail.com?subject=Exclus%C3%A3o%20de%20dados%20-%20Dengue%20Tracker">
            mateusoliveiranunes2@gmail.com
          </a>{" "}
          com o assunto <strong>"Exclusão de dados - Dengue Tracker"</strong>,
          a partir do mesmo e-mail cadastrado na conta (ou informando o
          e-mail usado no login com Google/Facebook). Confirmaremos a
          identidade e concluiremos a exclusão em até 15 dias, respondendo
          pelo mesmo e-mail.
        </p>

        <h2>O que é excluído</h2>
        <ul>
          <li>Dados de cadastro: nome, e-mail, CPF e credenciais.</li>
          <li>Vínculo com login social (Google/Facebook).</li>
          <li>Focos reportados, descrições e fotos enviadas.</li>
        </ul>
        <p>
          Registros técnicos mínimos podem ser mantidos apenas pelo prazo
          exigido por obrigação legal, conforme a{" "}
          <Link to="/privacidade">Política de Privacidade</Link>.
        </p>

        <nav className="legal-footer">
          <Link to="/privacidade">Política de Privacidade</Link>
          <Link to="/termos">Termos de Uso</Link>
          <Link to="/">Página inicial</Link>
        </nav>
      </article>
    </main>
  )
}

export default DataDeletion
