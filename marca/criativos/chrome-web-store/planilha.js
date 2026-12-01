// Planilha só sugerida (igual ao carrossel): colunas A–E e barras cinza de larguras variadas.
const grade = document.getElementById('grade')
const larguras = [70, 45, 85, 60, 35, 90, 55, 75, 40, 65, 80, 50]
let html = '<span class="cab"></span>' + 'ABCDE'.split('').map((l) => `<span class="cab">${l}</span>`).join('')
for (let linha = 1; linha <= 10; linha++) {
  html += `<span class="cab">${linha}</span>`
  for (let col = 0; col < 5; col++) {
    const w = larguras[(linha * 3 + col * 5) % larguras.length]
    const vazio = (linha + col) % 4 === 0
    const sel = linha === 4 && col === 1 ? ' class="sel"' : ''
    html += `<span${sel}>${vazio ? '' : `<i style="width:${w}%"></i>`}</span>`
  }
}
grade.innerHTML = html
