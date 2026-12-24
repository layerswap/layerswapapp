export function shortenAddress(address: string) {
  if (address?.startsWith('ronin:')) {
    var stringAddress = address.replace('ronin:', '')
    return `ronin:${InnerShortenAddress(stringAddress)}`
  } else if (address?.startsWith('zksync:')) {
    var stringAddress = address.replace('zksync:', '')
    return `zksync:${InnerShortenAddress(stringAddress)}`
  } else {
    return InnerShortenAddress(address)
  }

  function InnerShortenAddress(address: string) {
    if (address?.length < 13)
      return address;
    return `${address?.substring(0, 20)}...${address?.substring(address?.length - 10, address?.length)}`
  }
}

export function shortenHash(address: string) {
  if (address?.length < 13)
    return address;
  return `${address?.substring(0, 8)}...${address?.substring(address?.length - 8, address?.length)}`
}