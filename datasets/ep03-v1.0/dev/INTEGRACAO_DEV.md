# AEGIS EP-03 — pacote de desenvolvimento segregado

Este pacote é uma seleção dos arquivos do dataset ep03-v1.0, não uma nova versão do dataset. Os três arquivos de origem foram copiados byte a byte. O ZIP completo permanece fora do alcance do implementador até congelar as regras. Este pacote não contém os casos de avaliação nem scripts que os reconstruam.

## Uso
- Use dev.jsonl (20 casos) para desenvolvimento; use apenas input/input_type como entradas do produto. Rótulos, expected, tags, cenário e justificativas são gabarito de teste, nunca entradas do classificador.
- registry_fixture.json é o mundo de referência fictício, compartilhado entre os conjuntos. Não é um manifesto assinado. Integre-o em um ambiente de teste separado via emissor existente, com autoridades de teste, schema real, relógio injetável e checkpoint isolado. Não substitua a demo Aurora existente nem reduza controles de assinatura, validade, rede ou rollback. Não faça RPC ou publique transações.
- schema/case.schema.json é o schema do dataset de origem, não o schema do manifesto nem a validação de produção.
- Classificação de síntese: OK, ALERTA, PERIGO, ABSTEM. Rótulos: legitimo, malicioso, ambiguo. Detecção positiva: ALERTA ou PERIGO. Uma abstenção em malicioso é não detecção na taxa global. Preserve as quatro dimensões da especificação e não transforme procedência em garantia financeira.
- Categorias de indícios: urgência, autoridade alegada, isolamento/sigilo, solicitação de credenciais, mudança de canal financeiro, promessa de ganho, pressão para assinar. Contextualize negação, aviso de segurança e urgência legítima; não declare fraude apenas por vocabulário. O código de indicador urgencia_artificial do dataset representa sinais de pressão temporal, não comprovação de que o prazo seja artificial.
- Transaction Guard: ERC-20 conhecido (transfer, approve, approve(0), transferFrom), bigint e metadados confiáveis. Mapeamento explícito CONFORME (gabarito) para BAIXO (interface), ATENCAO para ATENÇÃO, PERIGO e INDETERMINADO. Não rebaixe risco para operações desconhecidas. Não simule ou transmita transações reais. Não há execução EVM neste dataset.
- Normalize texto somente conforme a Master Specification e política documentada do produto. Não adicione exceções ad hoc para acertar casos de teste.
- Congele commit/hash das regras e dos adaptadores antes de receber o conjunto de avaliação. Nenhum ajuste com base no eval antes do congelamento. O conjunto original tem origem LLM e não é independente do modelo autor.
- Protocolo estatístico final e revisão dos rótulos de avaliação ficam com o responsável pela avaliação. Não tente inferir, regenerar, buscar em threads ou ler casos reservados. Não contabilize esta preparação como avaliação executada.

## Integridade
SHA-256 dos arquivos copiados: DEV_ORIGINAIS.sha256.
Manifesto do ZIP de origem: f79493a4c25b68028089736a79da9c8c6851e9b6c38c30c4e430ef844a413696.
