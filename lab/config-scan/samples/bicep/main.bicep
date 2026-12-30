// わざと危なく書いた見本。デプロイしないこと。
// 検査の道具が何を見つけるかを確かめるためだけに置いている。

param location string = resourceGroup().location

// HTTP を許し、TLS 1.0 を許し、Blob の公開を許している
resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'configscansample'
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    supportsHttpsTrafficOnly: false
    minimumTlsVersion: 'TLS1_0'
    allowBlobPublicAccess: true
    publicNetworkAccess: 'Enabled'
  }
}

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'config-scan-sample-plan'
  location: location
  sku: {
    name: 'B1'
  }
}

// HTTPS だけにしていない・FTP を許している・古い TLS を許している
resource web 'Microsoft.Web/sites@2023-12-01' = {
  name: 'config-scan-sample-web'
  location: location
  properties: {
    serverFarmId: plan.id
    httpsOnly: false
    siteConfig: {
      ftpsState: 'AllAllowed'
      minTlsVersion: '1.0'
    }
  }
}
