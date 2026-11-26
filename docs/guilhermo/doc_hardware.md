## Comunicação serial MODBUS-RTU

A comunicação entre os controladores das antenas e o conversor Ethernet/RS-485 é realizada por meio do protocolo MODBUS-RTU (doravante denominado MODBUS) sobre um barramento RS-485 *half-duplex*. Nesta condição, o controlador principal atua como mestre (*master*) e os controladores das antenas como escravos (*slaves*). Conforme o MODBUS, o controlador principal (*master*) inicia a transmissão e toda requisição realizada recebe do controlador da antena (*slave*) uma resposta informando a validade ou não do comando enviado.

No monitoramento do sistema serão usados os *Input Registers*. Na configuração e no controle, os *Holding Registers*.

> Os endereços de *Input Registers* e *Holding Registers* pertencem a espaços lógicos independentes no MODBUS, podendo reutilizar os mesmos valores hexadecimais.

### Monitoramento

Os endereços a seguir correspondem aos ***Input Registers*** MODBUS, onde os dados do estado da antena são armazenados. Os registradores podem ser lidos com o código de função `0x04`, mas não podem ser escritos.

***Tabela 6.*** *Input Registers (leitura)*

| Endereço <br> (hex) | Grupo / Registrador | Tamanho <br> (16 bits) | Formatação <br> (int:dec) | Faixa de valores | Unidade |
|:--:|:--|:--:|:--:|:--:|:--:|
| | ***Registradores de estado do controlador de movimento da antena*** | | | | |
| 0000 | Data e hora (timestamp) | 4 | UTC Epoch Milliseconds (64 bits) | 0…2<sup>64</sup>−1 | ms |
| 0004 | Estado do controle de movimento da antena | 1 | bits | 0…2<sup>16</sup>−1 | - |
| | ***Registradores de estado do eixo Azimute e Elevação (+10)*** | | | | |
| 0005 | Posição atual | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 0007 | Posição desejada | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 0009 | Posição para iniciar a frenagem | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 000B | Velocidade | 1 | Ponto fixo (1:4) | 0…2<sup>16</sup>−1 | °/s |
| 000C | Velocidade desejada | 1 | Ponto fixo (1:4) | 0…2<sup>16</sup>−1 | °/s |
| 000D | Estado da máquina de estados do controle do movimento | 1 | bits | 0…2<sup>16</sup>−1 | - |
| 000E | Estado do eixo | 1 | bits | 0…2<sup>16</sup>−1 | - |
| | ***Registradores de estado da fonte de alimentação*** | | | | |
| 0019 | Valor mínimo da tensão elétrica da fonte de alimentação desde a última leitura | 1 | Ponto fixo (2:3) | 0…2<sup>16</sup>−1 | V |
| 001A | Valor máximo da tensão elétrica da fonte de alimentação desde a última leitura | 1 | Ponto fixo (2:3) | 0…2<sup>16</sup>−1 | V |
| 001B | Valor médio (média aritmética) da tensão elétrica da fonte de alimentação desde a última leitura | 1 | Ponto fixo (2:3) | 0…2<sup>16</sup>−1 | V |
| | ***Registradores de estado do firmware*** | | | | |
| 001C | Versão do firmware | 1 | Inteiro sem sinal | 0…2<sup>16</sup>−1 | - |
| | ***Lista de coordenadas para seguimento de percurso*** | | | | |
| 001D | Coordenada 0 – Azimute | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 001F | Coordenada 0 – Elevação | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 0021 | Horário 0 | 4 | UTC Epoch Milliseconds (64 bits) | 0…2<sup>64</sup>−1 | ms |
| 001D+8·n | Coordenada *n* – Azimute | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 001F+8·n | Coordenada *n* – Elevação | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 0021+8·n | Horário *n* | 4 | UTC Epoch Milliseconds (64 bits) | 0…2<sup>64</sup>−1 | ms |

> Para registradores duplicados por eixo, os endereços apresentados referem-se ao eixo Azimute. Os *Input Registers* do eixo Elevação são obtidos somando-se um offset fixo de 10 registradores MODBUS.

Os registradores de posição e velocidade são destinados à comunicação e não refletem, necessariamente, variáveis internas em tempo real. O firmware atualiza o(s) registrador(es) imediatamente antes da resposta MODBUS, quando ocorre uma leitura.

> Na leitura dos registradores de posição, que ocupam dois registradores, a atualização do valor acontece quando se solicita a leitura do registrador de menor endereço.

Cada ponto do percurso ocupa 8 registradores MODBUS consecutivos. O valor máximo de *n*, na lista de coordenadas, é definido no firmware. O valor de pontos de percurso disponíveis para ser preenchidos pode ser lido no registrador de estado de movimento da antena nos bits "Quantidade de pontos disponíveis para traçar percurso". Se a antena estiver com o bit "Aguardando dados para percurso" em 1, esse valor representa a quantidade máxima de pontos disponíveis para traçar um percurso. Os valores de *n* iniciam em zero.

A seguir se detalham os possíveis valores e significado de cada bit dos registradores de monitoramento.

***Tabela 7.*** *Bits de estado do movimento da antena*

| Bit | Descrição | Possíveis valores |
|:--:|:--|:--|
| ***15..0*** | ***Estado do controle de movimento da antena*** | |
| 0..1 | Modo de funcionamento do controle | 00: Absoluto, 01: Incremental, 10: Polar, 11: Seguimento |
| 2 | Estado de sincronismo da antena com o percurso estabelecido (usado apenas no modo Seguimento e ativo se pelo menos um dos eixos estiver fora de sincronismo) | 0: sincronizado, 1: fora de sincronismo |
| 3 | Estado dos alarmes (ativo se pelo menos um dos sinais ALM dos drivers dos motores estiver ativo). Indica perda de passos no motor | 0: inativo, 1: ativo |
| 4 | Estado dos limites de fim de curso (ativo se pelo menos um dos sensores de fim de curso estiver ativo) | 0: inativo, 1: ativo |
| 5..6 | Estado do percurso | 0: último percurso concluído (lista vazia), 1: percurso em execução, 2: falha na execução do percurso |
| 7 | Se ativo, a última tentativa de salvar ou ler a configuração na NVS deu erro | 0: inativo, 1: ativo |
| 15..8 | Quantidade de pontos disponíveis (vazios) para traçar percurso | 0..255 |

***Tabela 8.*** *Bits de estado do movimento dos eixos Azimute e Elevação*

| Bit | Descrição | Possíveis valores |
|:--:|:--|:--|
| 0 | Habilitação do motor | 0: desabilitado, 1: habilitado |
| 1 | Movimento do motor | 0: parado, 1: em movimento |
| 2 | Sentido de movimento atual | 0: horário (positivo), 1: anti-horário (negativo) |
| 3 | Sentido de movimento desejado (depende da posição atual e da desejada) | 0: horário (positivo), 1: anti-horário (negativo) |
| 4 | Rampa de aceleração | 0: inativa, 1: ativa |
| 5 | Rampa de desaceleração | 0: inativa, 1: ativa |
| 6 | Rampa de frenagem | 0: desabilitada, 1: habilitada |
| 7 | Sincronismo com o satélite | 0: sincronizado, 1: fora de sincronismo |
| 8 | Alarme do driver do motor (sinal ALM) | 0: inativa, 1: ativa |
| 9 | Limite de fim de curso mínimo | 0: inativo, 1: ativo |
| 10 | Limite de fim de curso máximo | 0: inativo, 1: ativo |

A *rampa de aceleração e desaceleração* (bits 4 e 5) indicam que o eixo está, naquele instante, efetivamente aplicando a rampa de aceleração ou desaceleração.

A *rampa de frenagem* (bit 6) indica que a lógica de desaceleração está configurada para atingir a *velocidade mínima* antes de chegar à posição desejada. No modo de seguimento, quando existir mais pontos a serem atingidos, a *rampa de frenagem* fica desabilitada no final de cada trecho e apenas se muda a velocidade após ter terminado o percurso atual, para atingir a velocidade do novo percurso.

### Controle e configuração

Os endereços a seguir correspondem aos ***Holding Registers*** MODBUS, onde os dados de configuração e controle da antena são armazenados. Os registradores podem ser escritos com os códigos de função `0x06` e `0x10` e lidos com o código de função `0x03`.

> Os valores de configuração devem ser selecionados com cautela. Eles dependem das características mecânicas e elétricas do sistema. Um valor errado pode causar um funcionamento indesejado ou danificar o sistema.

***Tabela 9.*** *Holding Registers (leitura/escrita)*

| Endereço <br> (hex) | Grupo / Registrador | Tamanho <br> (16 bits) | Formatação <br> (int:dec) | Faixa de valores | Unidade |
|:--:|:--|:--:|:--:|:--:|:--:|
| | ***Registradores de configuração do MODBUS*** | | | | |
| 0000 | Identificador do escravo | 1 | Inteiro sem sinal | 1..254 | - |
| 0001 | Velocidade de comunicação (baud rate) | 1 | Inteiro sem sinal | 0: 9600 · 1: 19200 · 2: 38400 · 3: 57600 · 4: 115200 · 6: 256000 | bps |
| | ***Registradores de configuração dos eixos Azimute e Elevação (+8)*** | | | | |
| 0002 | Posição mínima da antena | 1 | Ponto fixo (3:1) | 0…2<sup>16</sup>−1 | ° |
| 0003 | Posição máxima da antena | 1 | Ponto fixo (3:1) | 0…2<sup>16</sup>−1 | ° |
| 0004 | Velocidade mínima da antena | 1 | Ponto fixo (1:4) | 0…2<sup>16</sup>−1 | °/s |
| 0005 | Velocidade máxima da antena | 1 | Ponto fixo (1:4) | 0…2<sup>16</sup>−1 | °/s |
| 0006 | Aceleração da antena | 1 | Ponto fixo (2:3) | 0…2<sup>16</sup>−1 | ×10<sup>−3</sup> °/s² |
| 0007 | Desaceleração da antena | 1 | Ponto fixo (2:3) | 0…2<sup>16</sup>−1 | ×10<sup>−3</sup> °/s² |
| 0008 | Pulsos por volta do motor de passo | 1 | Inteiro sem sinal | 0…2<sup>16</sup>−1 | pulsos |
| 0009 | Relação de transformação do redutor (voltas no lado do motor, necessárias para gerar uma volta no lado da carga) | 1 | Inteiro sem sinal | 0…2<sup>16</sup>−1 | - |
| | ***Registradores de configuração do monitoramento da fonte*** | | | | |
| 0012 | Coef. Calibração da Medição da Tensão (multiplica à tensão calculada para ajuste do valor, geralmente próximo de 1) | 1 | Ponto fixo (1:4) | 0…2<sup>16</sup>−1 | - |
| | ***Registradores para o controle do funcionamento*** | | | | |
| 0013 | Comando | 1 | bits | 0…2<sup>16</sup>−1 | - |
| 0014 | Dado 0 | 1 | - | - | - |
| 0015 | Dado 1 | 1 | - | - | - |
| 0016 | Dado 2 | 1 | - | - | - |
| 0017 | Dado 3 | 1 | - | - | - |
| 0018 | Dado 4 | 1 | - | - | - |
| 0019 | Dado 5 | 1 | - | - | - |
| 001A | Dado 6 | 1 | - | - | - |
| 001B | Dado 7 | 1 | - | - | - |

> Para registradores duplicados por eixo, os endereços apresentados referem-se ao eixo Azimute. Os *Holding Registers* do eixo Elevação são obtidos somando-se um offset fixo de 8 registradores MODBUS.

Com o intuito de conseguir manter a comunicação, os valores da configuração do *Identificador do escravo* e da *Velocidade de comunicação* serão atualizados após reinício do sistema.

#### Uso de comandos para o controle do sistema

O conjunto de comandos, especificados na Tabela 10, podem ser utilizados para governar o funcionamento do sistema, incluindo a movimentação e a definição da trajetória.

Para evitar execução com dados parciais, o firmware executa o comando somente quando o último registrador de dados (Dado 7) é escrito. O registrador Comando deve ser escrito antes dos dados. Recomenda-se enviar o comando e os dados em uma única operação `0x10`, iniciando no endereço do registrador Comando.

> Os valores não utilizados podem ser enviados com qualquer valor (são ignorados pelo firmware).

A seguir um exemplo de movimento absoluto no eixo azimute (E=1):

| Endereço <br> (hex) | Nome do registrador | Conteúdo | Valor <br> (hex) | Observação |
|:--:|:--|:--|:--:|:--|
| 0013 | Comando | Movimento absoluto – eixo Azimute | 1101 | Executa o comando |
| 0014 | Dado 0 | Posição 12,3456 ° – LSW | E240 | Palavra menos significativa (LSW) do valor inteiro ponto fixo 123456 |
| 0015 | Dado 1 | Posição 12,3456 ° – MSW | 0001 | Palavra mais significativa (MSW) do valor inteiro ponto fixo 123456 |
| 0016 | Dado 2 | Velocidade 1,25 °/s | 30D4 | 12500 |
| 0017 | Dado 3 | Não utilizado | 0000 | Ignorado pelo firmware |
| 0018 | Dado 4 | Não utilizado | 0000 | Ignorado pelo firmware |
| 0019 | Dado 5 | Não utilizado | 0000 | Ignorado pelo firmware |
| 001A | Dado 6 | Não utilizado | 0000 | Ignorado pelo firmware |
| 001B | Dado 7 | Não utilizado | 0000 | Ignorado pelo firmware |

> O registrador Comando será zerado quando o comando for executado. Qualquer leitura posterior devolverá o valor zero.

***Tabela 10.*** *Lista de comandos*

| Offset relativo ao registrador Comando | Comando / Dados (hex) | Tamanho <br> (16 bits) | Formatação <br> (int:dec) | Faixa / valores | Unidade |
|:--:|:--|:--:|:--:|:--|:--:|
| | ***Frenagem imediata e desabilitação de um ou ambos eixos*** | | | | |
| 0 | 100E, onde *E* identifica o eixo | 1 | Inteiro sem sinal | E = 0: ambos os eixos <br> E = 1: eixo Azimute <br> E = 2: eixo Elevação | - |
| | ***Frenagem suave e desabilitação de um ou ambos eixos*** | | | | |
| 0 | 101E, onde *E* identifica o eixo | 1 | Inteiro sem sinal | E = 0: ambos os eixos <br> E = 1: eixo Azimute <br> E = 2: eixo Elevação | - |
| | ***Movimento de um ou ambos eixos para uma posição absoluta (modo absoluto)*** | | | | |
| 0 | 110E, onde *E* identifica o eixo | 1 | Inteiro sem sinal | E = 0: ambos os eixos <br> E = 1: eixo Azimute <br> E = 2: eixo Elevação | - |
| 1 | Posição absoluta | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 3 | Velocidade | 1 | Ponto fixo (1:4) | 0…2<sup>16</sup>−1 | °/s |
| | ***Movimento de um ou ambos eixos relativo à posição atual (modo incremental)*** | | | | |
| 0 | 120E, onde *E* identifica o eixo | 1 | Inteiro sem sinal | E = 0: ambos os eixos <br> E = 1: eixo Azimute <br> E = 2: eixo Elevação | - |
| 1 | Incremento ou decremento na posição | 2 | Ponto fixo com sinal (3:4) | −2<sup>31</sup>..2<sup>31</sup>−1 | ° |
| 3 | Velocidade | 1 | Ponto fixo (1:4) | 0…2<sup>16</sup>−1 | °/s |
| | ***Movimento de ambos eixos relativo à posição inicial (modo polar conjunto)*** | | | | |
| 0 | 1300 | 1 | - | - | - |
| 1 | Posição no eixo Azimute | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 3 | Posição no eixo Elevação | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 5 | Velocidade no eixo Azimute | 1 | Ponto fixo (1:4) | 0…2<sup>16</sup>−1 | °/s |
| 6 | Velocidade no eixo Elevação | 1 | Ponto fixo (1:4) | 0…2<sup>16</sup>−1 | °/s |
| | ***Inicia seguimento do percurso em ambos eixos, conforme lista de pontos*** | | | | |
| 0 | 1500 | 1 | - | - | - |
| | ***Interrompe seguimento do percurso em ambos eixos*** | | | | |
| 0 | 1501 | 1 | - | - | - |
| | ***Adiciona ponto na lista de seguimento de percurso*** | | | | |
| 0 | 1504 | 7 | - | - | - |
| 1 | Posição no eixo Azimute | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 3 | Posição no eixo Elevação | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 5 | Horário | 4 | UTC Epoch Milliseconds (64 bits) | 0…2<sup>64</sup>−1 | ms |
| | ***Apaga lista de coordenadas para seguimento de percurso e interrompe seguimento*** | | | | |
| 0 | 15AF | 1 | - | - | - |
| | ***Calibração da posição*** | | | | |
| 0 | 2000 | 1 | - | - | - |
| 1 | Posição atual (medida) em azimute | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| 3 | Posição atual (medida) em elevação | 2 | Ponto fixo (3:4) | 0…2<sup>32</sup>−1 | ° |
| | ***Atualiza horário do RTC (timestamp)*** | | | | |
| 0 | 8000 | 1 | - | - | - |
| 1 | Horário atualizado | 4 | UTC Epoch Milliseconds (64 bits) | 0…2<sup>64</sup>−1 | ms |
| | ***"Reseta" sistema*** | | | | |
| 0 | A500 | 1 | - | - | - |
| | ***Restaura os valores de configuração de fábrica*** | | | | |
| 0 | A5A5 | 1 | - | - | - |
| | ***Habilitação do motor de um ou ambos eixos*** | | | | |
| 0 | A0SE, onde *E* identifica o eixo e *S* o estado do pino. Habilita ou inabilita um motor ou ambos | 1 | Inteiro sem sinal | E = 0: ambos os eixos <br> E = 1: eixo Azimute <br> E = 2: eixo Elevação <br> S = 0: inabilita <br> S = 1: habilita | - |

> Offsets indicam registradores localizados depois do registrador Comando.

> O comando **Habilitação do motor** permite, com um pulso negativo (inabilitar e depois habilitar), *resetar* o driver quando estiver em estado de alarme. Quando ocorrer o alarme, o motor é automaticamente inabilitado no firmware.

> Os valores máximos e mínimos de posição e de velocidade estarão limitados pelos valores definidos na configuração. Caso se envie um valor fora dessa faixa, o valor atribuído será reduzido ou aumentado para um desses limites.

### Unidades de medida

A unidade utilizada para expressar a posição ou apontamento da antena é *graus decimais (°)*. Os valores são formatados como ponto fixo com 3 inteiros e quatro casas decimais (3:4).

Para expressar a velocidade da antena se utiliza *graus por segundo (°/s)*. Os valores são formatados como ponto fixo com 1 inteiro e quatro casas decimais (1:4).

A aceleração da antena se indica em *graus por segundo ao quadrado (°/s²)*. Os valores são formatados como ponto fixo com 2 inteiros e três casas decimais (2:3).

O sistema transforma as unidades utilizadas na comunicação para as unidades utilizadas internamente para o controle, após a recepção, conforme os valores armazenados nos Holding Registers *Pulsos por volta do motor de passo (PV)* e *Relação de transformação do redutor (RT)*, e a fórmula a seguir.

```text
Posição[passos]      = (PV × RT) / (360 × 10000) × Posição[graus]

Velocidade[pps]      = (PV × RT) / (360 × 10000) × Velocidade[graus/s]

Aceleração[pps/ms]   = (PV × RT) / (360 × 1000)  × 10⁻³ × Aceleração[graus/s²]
```

Os fatores 1000 e 10000, nos denominadores, decorrem da utilização de três ou quatro casas decimais nos formatos de ponto fixo adotados.

Os fatores 10⁻³ da fórmula de aceleração transformam o valor para milissegundos.

### Formatação de valores maiores de 16 bits em registradores MODBUS

Os valores de *Posição* ocupam por padrão 32 bits (com e sem sinal), e são armazenados em 2 registradores MODBUS (2 × 16 bits).

O valor *UTC Timestamp Epoch Milliseconds* ocupa por padrão 64 bits sem sinal, e é armazenado em 4 registradores MODBUS (4 × 16 bits).

Todos os valores numéricos que ocupam mais de um registrador MODBUS (16 bits) são representados com:

* **Ordem de bytes dentro de cada registrador em big-endian**, conforme o padrão MODBUS (byte mais significativo primeiro dentro do registrador de 16 bits);
* **Ordem de registradores em little-endian**, ou seja, o registrador menos significativo vem primeiro (*LSW first*).

Por exemplo, para um valor de 32 bits em hexadecimal `0x12345678` armazenado em dois registradores consecutivos:

* Valor completo: `0x12345678`
* Registrador N (endereço base): conterá os 16 bits menos significativos → `0x5678`
* Registrador N+1: conterá os 16 bits mais significativos → `0x1234`
