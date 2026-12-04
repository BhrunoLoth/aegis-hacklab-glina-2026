/**
 * Linguagem simples: explicações curtas de termos técnicos, abertas por clique, toque ou teclado
 * (Enter/Espaço abre e fecha; Esc fecha). Texto fixo e revisado: nada aqui depende da entrada da pessoa.
 * Não é recomendação de investimento.
 */
import { type ReactNode, useId, useState } from "react";

export type TermKey =
  | "carteira"
  | "token"
  | "smart-contract"
  | "approve"
  | "spender"
  | "revogacao-registro"
  | "revogacao-permissao"
  | "procedencia"
  | "engenharia-social"
  | "atualidade"
  | "sepolia";

export const GLOSSARY: Record<TermKey, { term: string; text: string }> = {
  carteira: { term: "Carteira", text: "Endereço em blockchain que guarda seus tokens. Quem tem a chave privada dela pode movimentá-los. O AEGIS nunca pede essa chave." },
  token: { term: "Token", text: "Ativo digital controlado por um contrato em blockchain, como o aBRL fictício desta demonstração." },
  "smart-contract": { term: "Smart contract", text: "Programa publicado em blockchain que executa regras automaticamente, como transferir tokens ou guardar permissões de gasto." },
  approve: { term: "Approve", text: "Assinatura que autoriza outro endereço a gastar seus tokens depois, até um limite. Não move nada na hora, mas permite movimentações futuras sem nova confirmação sua." },
  spender: { term: "Spender", text: "Endereço que recebe, por um approve, o direito de gastar seus tokens." },
  "revogacao-registro": { term: "Revogação no registro", text: "A instituição cancela, no registro assinado, um link, uma carteira ou um comunicado que antes era oficial. Depois disso, ele deixa de ser reconhecido." },
  "revogacao-permissao": { term: "Revogação de permissão", text: "Você zera uma permissão de gasto concedida antes (approve com valor 0). Não devolve o que já foi gasto." },
  procedencia: { term: "Procedência", text: "Se o item veio mesmo da instituição, por comparação exata com o registro assinado por ela. Parecido não conta como igual." },
  "engenharia-social": { term: "Engenharia social", text: "Manipulação para levar alguém a agir sem conferir: pressa, medo, autoridade falsa ou promessa de ganho." },
  atualidade: { term: "Atualidade", text: "Se o registro conferido ainda é a versão mais recente. A assinatura prova a origem; a atualidade só se observa no contrato público." },
  sepolia: { term: "Sepolia", text: "Rede de teste pública do Ethereum. Os tokens dela não têm valor. O AEGIS publica nela a versão do registro, para a consulta de atualidade." },
};

/** Termo com explicação sob demanda (botão nativo: funciona com teclado, toque e leitor de tela). */
export function Term({ k, children }: { k: TermKey; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const g = GLOSSARY[k];
  return (
    <span className="term">
      <button
        type="button"
        className="term-btn"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {children ?? g.term}
        <span className="sr-only"> (o que é?)</span>
      </button>
      {open && (
        <span className="term-pop" id={id} role="note">
          <strong>{g.term}:</strong> {g.text}
        </span>
      )}
    </span>
  );
}

/** Lista completa (ajuda e recepção). */
export function GlossaryList() {
  return (
    <dl className="glossary-list">
      {(Object.keys(GLOSSARY) as TermKey[]).map((k) => (
        <div key={k}>
          <dt>{GLOSSARY[k].term}</dt>
          <dd>{GLOSSARY[k].text}</dd>
        </div>
      ))}
    </dl>
  );
}
