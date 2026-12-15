# OCR nativo do Windows (Windows.Media.Ocr) sobre uma imagem PNG.
#
# Usado só pela bancada de pesquisa (scripts/bancada-ocr.ts) como comparação com
# o tesseract.js. Não serve ao site: é API do sistema operacional, fora do
# alcance do navegador. Devolve em JSON as palavras com a caixa em pixels, no
# mesmo formato de PalavraOcr (src/domain/historico/ocr.ts).
#
# Uso: powershell -File scripts/ocr-windows.ps1 <imagem.png> <saida.json>
param(
  [Parameter(Mandatory = $true)][string]$Imagem,
  [Parameter(Mandatory = $true)][string]$Saida
)

$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGenerico = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Aguardar($Operacao, [Type]$Tipo) {
  $tarefa = $asTaskGenerico.MakeGenericMethod($Tipo).Invoke($null, @($Operacao))
  $tarefa.Wait(-1) | Out-Null
  $tarefa.Result
}

[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
[void][Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
[void][Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]

$caminho = (Resolve-Path $Imagem).Path
$arquivo = Aguardar ([Windows.Storage.StorageFile]::GetFileFromPathAsync($caminho)) ([Windows.Storage.StorageFile])
$fluxo = Aguardar ($arquivo.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decodificador = Aguardar ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($fluxo)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Aguardar ($decodificador.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])

$motor = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('pt-BR'))
if ($null -eq $motor) { throw 'Idioma pt-BR do OCR do Windows não instalado.' }
$resultado = Aguardar ($motor.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])

# O OCR do Windows não informa confiança por palavra: todas saem com 100.
$palavras = foreach ($linha in $resultado.Lines) {
  foreach ($p in $linha.Words) {
    $r = $p.BoundingRect
    [ordered]@{
      texto     = $p.Text
      x0        = $r.X
      y0        = $r.Y
      x1        = $r.X + $r.Width
      y1        = $r.Y + $r.Height
      confianca = 100
    }
  }
}
$fluxo.Dispose()
# Grava em arquivo: a saída padrão do PowerShell 5.1 redirecionada perde os acentos.
$json = ConvertTo-Json -InputObject @($palavras) -Compress -Depth 3
[System.IO.File]::WriteAllText($Saida, $json, (New-Object System.Text.UTF8Encoding $false))
