// Gera e baixa um CSV que abre certo no Excel pt-BR:
// separador ";", vírgula decimal, aspas quando preciso e BOM UTF-8 (para acentos e °C / m³)

function escapar(valor) {
  if (valor === null || valor === undefined) return '';
  let texto = typeof valor === 'number' ? String(valor).replace('.', ',') : String(valor);
  if (/[";\r\n]/.test(texto)) texto = `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

export function baixarCsv(nomeArquivo, cabecalho, linhas) {
  const conteudo = [cabecalho, ...linhas]
    .map((linha) => linha.map(escapar).join(';'))
    .join('\r\n');

  const blob = new Blob(['﻿' + conteudo], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
