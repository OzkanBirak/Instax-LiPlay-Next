// Keep the hardware-tested architecture until the optional New Architecture build is validated.
module.exports = ({config}) => ({...config,newArchEnabled:process.env.INSTAX_NEW_ARCH==='1'});
