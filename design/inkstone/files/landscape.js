function paintRiver(canvas, night) {
  const brush = canvas.getContext('2d')
  const scale = canvas.width / 1200
  brush.setTransform(scale, 0, 0, scale, 0, 0)
  brush.clearRect(0, 0, 1200, 480)
  let seed = 8213
  function random(low, high) {
    seed = (1664525 * seed + 1013904223) >>> 0
    return low + (high - low) * seed / 4294967296
  }
  const mist = night ? '#253d43' : '#fcfbf4'
  const stone = night ? '#091b21' : '#223b38'
  const sun = night ? '#f8eac8' : '#d74c2c'
  const palette = night
    ? ['#486568', '#55777a', '#486e75', '#365861', '#25444d', '#17343d', '#102a31']
    : ['#d1d7cb', '#adbbaf', '#8fa69d', '#708c83', '#506f69', '#395951', '#29423f']

  function gradient(start, end, stops, horizontal = false) {
    const fill = horizontal ? brush.createLinearGradient(start, 0, end, 0) : brush.createLinearGradient(0, start, 0, end)
    for (const [position, color] of stops) fill.addColorStop(position, color)
    return fill
  }

  function dot(left, top, radius, paint, opacity = 1, height = radius) {
    brush.globalAlpha = opacity
    brush.fillStyle = paint
    brush.beginPath()
    brush.ellipse(left, top, radius, height, 0, 0, 2 * Math.PI)
    brush.fill()
  }

  function stroke(points, paint, width, opacity = 1) {
    brush.strokeStyle = paint
    brush.globalAlpha = opacity
    brush.lineWidth = width
    brush.beginPath()
    for (const point of points) brush.lineTo(...point)
    brush.stroke()
  }

  function wash(left, top, width, height, color, opacity) {
    brush.save()
    brush.translate(left, top)
    brush.scale(width, height)
    const tint = brush.createRadialGradient(0, 0, 0, 0, 0, 1)
    tint.addColorStop(0, color)
    tint.addColorStop(1, color + '00')
    brush.fillStyle = tint
    brush.globalAlpha = opacity
    brush.fillRect(-1, -1, 2, 2)
    brush.restore()
  }

  function pine(left, base, size, paint, lean = 0) {
    const tip = left + size * lean
    const middle = left + size * (lean * .3 - .04)
    stroke([[left, base], [middle, base - size * .39], [tip, base - size]], paint, size * .038)
    for (let tier = 0; tier < 9; tier++) {
      const depth = tier / 12
      const top = base - size * (1 - depth)
      const trunk = tip + (middle - tip) * depth * 1.6
      const side = tier % 2 ? -1 : 1
      const spread = size * (.04 + random(.2, .44) * depth)
      const end = trunk + side * spread
      stroke([[trunk, top + size * .035], [end, top - size * .025]], paint, size * .019)
      for (let cluster = 0; cluster < 7; cluster++) {
        const offset = random(-1, 1)
        dot(end + offset * size * .12, top + (.038 * offset ** 2 + random(-.06, .015)) * size,
          size * random(.028, .083), paint, random(.6, 1), size * random(.013, .05))
      }
    }
  }

  function split(points, left, right, roughness) {
    const length = right[0] - left[0]
    if (length < 1.5) {
      points.push(right)
      return
    }
    const middle = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2 + random(-1, 1) * length ** .68 * roughness]
    split(points, left, middle, roughness)
    split(points, middle, right, roughness)
  }

  function ridge(layer, foot, outline, trees = 0) {
    const points = [outline[0]]
    for (let index = 1; index < outline.length; index++) split(points, outline[index - 1], outline[index], .32 + layer * .07)
    const ink = palette[layer]
    const top = Math.min(...points.map(point => point[1]))
    const ridgePath = new Path2D()
    ridgePath.moveTo(points[0][0], foot)
    for (const [left, height] of points) ridgePath.lineTo(left, height)
    ridgePath.lineTo(points.at(-1)[0], foot)
    ridgePath.closePath()
    brush.save()
    brush.clip(ridgePath)
    brush.globalAlpha = 1
    brush.fillStyle = gradient(top, foot, [[0, ink], [.36, ink + 'ed'], [.84, mist + 'dc'], [1, mist + '22']])
    if (layer >= 5) brush.fillStyle = gradient(top, foot, [[0, ink], [.75, ink], [1, stone + 'e3']])
    brush.fill(ridgePath)
    for (const [left, height] of points) {
      const span = Math.max(1, foot - height) * random(.15, 1)
      const drift = span * (.33 * Math.cos(left / 24) - .44)
      stroke([[left, height], [left + drift * .4, height + span * .6], [left + drift, height + span]],
        random(0, 1) < .44 ? stone : mist, random(.3, 3), random(.009, .075))
      if (random(0, 1) > .88) wash(left, height + span, span * .7, span * .5, mist, .09)
    }
    brush.restore()
    if (!trees) return
    for (const [left, height] of points) {
      if (height > foot - 2 || random(0, 1) > .27) continue
      const size = trees * random(.15, 1) * (.67 + .35 * Math.sin(left / 11))
      if (size > 6) pine(left, height + 2, size, ink, random(-.22, .22))
      else dot(left, height, size * .32, ink, .82, size)
    }
  }

  function tower(left, base) {
    brush.save()
    brush.translate(left, base)
    stroke([[0, -67], [0, -46]], stone, 1.2)
    dot(0, -62, 1.7, stone)
    for (let floor = 0; floor < 4; floor++) {
      const half = 18 - floor * 1.9
      const roof = -10 - floor * 12
      brush.fillStyle = stone
      brush.fillRect(-half * .49, roof, half * .98, 12)
      brush.beginPath()
      brush.moveTo(-half, roof - 3)
      brush.quadraticCurveTo(-half + 5, roof, 0, roof - 10)
      brush.quadraticCurveTo(half - 5, roof, half, roof - 3)
      brush.lineTo(half * .72, roof + 2)
      brush.lineTo(-half * .72, roof + 2)
      brush.fill()
      brush.fillStyle = night ? sun : mist
      for (const column of [-1, 0, 1]) brush.fillRect(column * half * .28 - 1, roof + 3, 2, 3.5)
    }
    brush.restore()
  }

  wash(713, 146, 307, 183, night ? '#b4e2d7' : '#ffc78b', .19)
  if (night) {
    for (let star = 0; star < 115; star++) {
      const left = random(120, 1080)
      const top = random(15, 170)
      dot(left, top, random(.4, 1.2), sun, Math.min(top / 100, random(.18, .88)))
    }
  }
  dot(712, 143, 53, sun)
  for (let spot = 0; spot < 2600; spot++) {
    const angle = random(0, 2 * Math.PI)
    const radius = Math.sqrt(random(0, 1)) * 53
    dot(712 + Math.cos(angle) * radius, 143 + Math.sin(angle) * radius, random(.2, .85), mist, .12)
  }
  wash(752, 168, 165, 5, mist, .77)
  wash(669, 174, 112, 3, mist, .58)
  ridge(0, 293, [[5,230],[116,154],[153,179],[262,112],[287,125],[351,65],[415,140],[445,133],[516,179],[594,149],[657,202],[736,184],[801,218],[877,163],[971,191],[1108,82],[1199,187]])
  ridge(1, 300, [[17,241],[174,160],[225,177],[276,126],[303,141],[328,109],[348,111],[389,166],[422,158],[471,215],[523,210],[580,188],[599,194],[687,248],[782,261]])
  ridge(2, 303, [[402,297],[610,247],[683,237],[740,209],[766,211],[801,183],[835,189],[896,128],[916,133],[938,106],[1001,177],[1065,158],[1195,251]], 4)
  wash(354, 230, 316, 25, mist, .93)
  wash(815, 253, 273, 31, mist, .98)
  ridge(3, 315, [[0,262],[100,219],[151,159],[178,164],[213,193],[232,188],[299,235],[344,220],[404,245],[429,245],[495,274],[559,285],[638,315]], 7)
  ridge(3, 319, [[550,319],[705,285],[780,255],[837,257],[902,214],[926,226],[1010,168],[1077,187],[1200,254]], 7)
  wash(612, 295, 432, 22, mist, .92)
  ridge(4, 321, [[646,321],[740,298],[800,293],[857,264],[903,275],[961,245],[1015,214],[1037,226],[1100,194],[1199,260]], 13)
  ridge(4, 321, [[0,254],[151,245],[220,262],[260,242],[311,272],[364,267],[490,313],[548,321]], 12)
  wash(296, 310, 294, 20, mist, .72)
  wash(918, 307, 271, 19, mist, .6)
  tower(331, 299)
  ridge(5, 323, [[28,295],[200,307],[246,290],[309,303],[341,292],[372,305],[394,302],[433,313],[476,323]], 10)
  ridge(5, 324, [[820,324],[853,313],[910,305],[963,285],[1012,302],[1064,258],[1190,260]], 16)
  ridge(6, 328, [[0,230],[116,248],[173,281],[212,295],[261,318],[309,328]], 24)
  ridge(6, 329, [[960,329],[1024,313],[1057,286],[1139,262],[1200,263]], 22)
  for (const [left, top, size, lean] of [[115,257,84,.17],[147,285,65,.24],[175,302,50,.15],[210,308,49,.31],[242,321,28,.12],[286,308,24,-.25],[362,308,25,.14],[977,306,47,-.15],[1002,307,54,.07],[1086,297,77,-.34],[1121,282,89,-.12]]) {
    pine(left, top, size, stone, lean)
  }
  for (let line = 0; line < 130; line++) {
    const left = random(40, 1170)
    const top = random(320, 331)
    stroke([[left, top], [left + random(10, 98), top]], mist, random(.4, 2.3), random(.16, .85))
  }
  const hills = document.createElement('canvas')
  hills.width = canvas.width
  hills.height = 330 * scale
  hills.getContext('2d').drawImage(canvas, 0, 0)
  for (let depth = 0; depth < 142; depth++) {
    const offset = random(-1, 1) * (3 + depth * .39)
    brush.globalAlpha = .35 * (1 - depth / 142) ** 1.6
    brush.drawImage(hills, 0, (328 - depth * 1.65) * scale, hills.width, scale * 2, offset, 330 + depth, 1200, 1.1)
  }
  for (let ripple = 0; ripple < 540; ripple++) {
    const left = random(80, 1100)
    const top = 326 + random(0, 1) ** 1.5 * 135
    const paint = random(0, 1) > .62 ? mist : palette[4]
    dot(left, top, random(1, 42), paint, random(.055, .29) * (465 - top) / 136, random(.27, .88))
  }
  for (let reflection = 0; reflection < 110; reflection++) {
    const depth = random(0, 1)
    const offset = random(-1, 1) * (58 - depth * 42)
    dot(712 + offset, 322 + depth * 126, random(.8, 18), sun, .57 * (1 - depth), random(.32, 1.15))
  }
  brush.globalAlpha = 1
  brush.globalCompositeOperation = 'destination-in'
  brush.fillStyle = gradient(0, 1200, [[0, '#0000'], [.055, '#0001'], [.18, '#000e'], [.25, '#000'], [.78, '#000'], [.95, '#0001'], [1, '#0000']], true)
  brush.fillRect(0, 0, 1200, 480)
  brush.fillStyle = gradient(0, 480, [[0, '#0000'], [.12, '#000'], [.8, '#000'], [.99, '#0000']])
  brush.fillRect(0, 0, 1200, 480)
  brush.globalCompositeOperation = 'source-over'
}
