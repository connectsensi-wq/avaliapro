# VisionMED — Design System & Arquitetura Visual (`coss.com/ui`)

Este documento é o contrato visual oficial do VisionMED. Toda nova tela ou refatoração deve seguir rigorosamente estas especificações para garantir consistência, alta fidelidade, acessibilidade e responsividade.

## 1. Filosofia e Linguagem
- **Base de componentes:** `coss.com/ui` (`@base-ui/react` + Tailwind CSS v4).
- **Superfícies em camadas (`Frame` + `FramePanel`):** containers externos com fundo sutil (`bg-muted/50`) envolvendo painéis internos limpos (`bg-card`) com borda hairline `1px` e sombra mínima (`shadow-xs`). **Nunca** usar `shadow-xl`, `shadow-2xl`, `rounded-3xl`, banners escuros com gradiente ou blobs de fundo.
- **Tema Light + Dark:** base neutra levemente esverdeada + acento Esmeralda. Todas as cores vivem em `app/globals.css` (bloco "PALETA EDITÁVEL") para troca rápida de tonalidade.
- **Navegação:** Navbar horizontal no topo (Light e Dark coerentes): `Painel`, `Cadastros & Operacional` (dropdown), `Financeiro & Repasses` (dropdown), `Analytics`, `Projeção de Impostos`.

## 2. Escala de Espaçamento, Bordas e Tipografia
- **Container principal:** `max-w-7xl mx-auto` com `space-y-6`.
- **Arredondamento (`border-radius`):**
  - `rounded-lg` (`8px`): botões, inputs, selects, itens internos de menu.
  - `rounded-xl` (`12px`): `FramePanel`, modais, sheets, cards internos.
  - `rounded-2xl` (`16px`): apenas o invólucro externo `Frame` (`p-1`).
  - `rounded-full`: badges/pills de status e botões circulares de ícone.
- **Tipografia (`Inter` em 100% do sistema — proibido `font-mono`):**
  - Título de página (`H1`): `text-2xl font-semibold tracking-tight text-foreground`
  - Subtítulo de página: `text-sm text-muted-foreground`
  - Título de `Frame`: `text-sm font-semibold text-foreground`
  - Labels e metadados: `text-xs font-medium text-muted-foreground`
  - **Obrigatório:** `tabular-nums` (sem `font-mono`) em todos os valores monetários, percentuais, CNPJs, datas e números de NFS-e.

## 3. Padrões de Wireframe
1. **Listagens (Estilo Linear Confortável dentro de `Frame`):**
   - Cada item ocupa ~72–80px em 2 linhas de contexto:
     - Linha 1: identificador principal (nome/cliente/documento) + badges semânticos.
     - Linha 2: metadados secundários + valores alinhados à direita em `tabular-nums` + ações discretas.
   - Divisórias `1px` (`divide-y divide-border`) dentro de `FramePanel`, com hover suave (`hover:bg-muted/40`).
2. **Formulários:**
   - Cadastros e edições rápidas: **Painel Lateral (`Sheet`)** estilo Linear.
   - Emissão e edição de NFS-e: **Página dedicada** (`/invoices/new` e `/invoices/[id]/edit`) para evitar perda de preenchimento por `Esc`.
3. **Estados Semânticos (`StatusBadge`):**
   - Sucesso / Autorizada / Pago / Ativo: `emerald`
   - Aviso / Pendente / Divergência / Alerta: `amber`
   - Erro / Cancelada / Rejeitada / Vencida: `rose`
   - Info / Parcial / Em processamento: `sky`
   - Neutro / Rascunho / Inativo: `slate`
