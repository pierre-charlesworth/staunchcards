/* The rare colour of each line: the same shapes, these fills swapped (old:new). Ink stays ink, and the pixel details
   (eyes, cheeks, hearts) keep their colours, apart from the cat's stripes. */
export const RARE = {
  ar: [
    'ffd942:ff9ec4 ffe270:ffc2dc e0a820:d86898 e8f4ff:fff4c8 b8d0f0:e8d080',   // rose bee
    'e8bc70:f4f0e8 f0c880:fffcf4 d8a860:dcd6c8 b08040:a49c90 c09048:beb6a8 ffe8c0:f8dcd4 d8b880:d8aca4 e8505c:30a8a0 b03848:1c7874',   // white camel
    'd89858:8494b8 a86c38:5c6a90 e8a860:9cacd0 b87840:6e7ca4 8c5430:444e74 68381c:2c3454 c8844c:7484a8 9c6030:525e84 fff0d0:a8b8d8 d8c098:7c8cb0 f8c880:8494b8 ffffff:d0d8ee',   // blue hound
    'faf0d4:dccaf8 d0c4a0:a890d8 fff8e4:ece0ff d8ccac:baa4e2 e8dcc0:c8b4ec c0b090:9880c8 e8c8a0:f8c8d8 c8a880:d89cb4 e8505c:f8b838 b03848:c08418',   // lilac llama
    'b8a8f0:f89878 8c7cc8:c86450 ccc0fa:ffb498 9c8cd8:d87c64 7088d8:d85878 5060a8:a03458 a8a0f0:ffb070 7870c0:d07c44 ece8fa:fff0e0 b8b0d8:e0c0a8 f8f4ff:fff8ee c0b8e0:e8ccb4',   // sunset moth
  ],
  it: [
    'f09840:8490a8 f8a850:9ca8c0 c87830:647088 fcb460:b0bcd4 d08838:7884a0',   // silver cat
    '7088d8:ececf4 5060a8:b4b4cc 5e71c6:ccccde 404c86:8c8cac ece8fa:ffffff c0b8e0:d8d8e8',   // snowy owl
    'ffd471:ffb4cc ffdc80:ffc8da d8a848:d87c9c c8a040:c06c8c b86c30:984070 fff0c0:fff0f4 d8c890:e8c0d0',   // pink giraffe
    '58b8a0:f08870 388878:b85040 68c8ac:fa9c80 409884:c86250 78d8b8:ffb294 48a890:da725a d8f8e8:ffeadc a8d8c0:ecbcaa',   // coral eel
    '5878e0:d84870 3c50a8:982850 48c068:9470e0 309048:6448a8 48b060:9470e0 308040:6448a8 f8a838:ffe070 d07820:d8a830 e8505c:38b0c0 7cd890:ffc0cc',   // berry lorikeet
  ],
};
export const swapsFor = (lang, species) => Object.fromEntries(RARE[lang][species].split(' ').map(pair => pair.split(':')));
