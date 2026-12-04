// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

/**
 * @title AegisTrustRegistry — ancoragem on-chain do registro institucional assinado (AEGIS v3.2, D13).
 * @notice Guarda apenas COMPROMISSOS (versão e keccak-256 do manifesto canônico). Nenhuma mensagem,
 *         documento, credencial ou dado pessoal é armazenado.
 *
 * Garantias (complementam o Trust Core, não o substituem):
 *  - só o PUBLICADOR autorizado envia transações de publicação;
 *  - cada publicação exige a assinatura EIP-712 `ManifestAnchor` da AUTORIDADE INSTITUCIONAL (a mesma raiz
 *    de confiança que assina o registro off-chain). Um publicador comprometido não consegue ancorar um
 *    digest que a instituição não assinou;
 *  - a versão é estritamente crescente: versões duplicadas ou regressivas são rejeitadas;
 *  - a troca do publicador exige assinatura da instituição (rotação e revogação do publicador).
 * Limites: comprometer a chave institucional compromete o registro (como no Trust Core); não há rotação da
 *  chave institucional neste contrato (exige novo contrato e nova distribuição da raiz); validade/expiração
 *  continua sendo verificada pelo Trust Core, não aqui.
 */
contract AegisTrustRegistry {
    bytes32 private constant DOMAIN_TYPEHASH = keccak256("EIP712Domain(string name,string version,uint256 chainId,bytes32 salt)");
    bytes32 private constant ANCHOR_TYPEHASH =
        keccak256("ManifestAnchor(string environment,string issuerId,uint64 registryVersion,bytes32 manifestHash,uint64 issuedAt,uint64 expiresAt)");
    bytes32 private constant ROTATION_TYPEHASH =
        keccak256("PublisherRotation(address registryContract,uint256 chainId,address newPublisher,uint64 nonce)");
    uint256 private constant HALF_N = 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0;

    struct Record {
        bytes32 manifestHash;
        uint64 issuedAt;
        uint64 expiresAt;
        uint64 blockNumber;
        uint64 timestamp;
    }

    address public immutable institution;
    bytes32 public immutable domainSeparator;
    bytes32 public immutable environmentHash;
    bytes32 public immutable issuerIdHash;
    string public environment;
    string public issuerId;

    address public publisher;
    uint64 public rotationNonce;
    uint64 public currentVersion;
    bytes32 public currentDigest;
    mapping(uint64 version => Record) private records;

    event RegistryAnchored(uint64 indexed version, bytes32 indexed manifestHash, bytes32 prevManifestHash, address publisher, uint64 issuedAt, uint64 expiresAt);
    event PublisherRotated(address indexed previous, address indexed next, uint64 nonce);

    error UnauthorizedPublisher(address sender);
    error DuplicateVersion(uint64 version);
    error RegressiveVersion(uint64 version, uint64 current);
    error EmptyDigest();
    error InvalidInstitutionSignature();
    error InvalidRotation();

    constructor(
        address institution_,
        address publisher_,
        string memory environment_,
        string memory issuerId_,
        string memory domainName,
        string memory domainVersion,
        uint256 domainChainId,
        bytes32 domainSalt
    ) {
        if (institution_ == address(0) || publisher_ == institution_) revert InvalidRotation();
        institution = institution_;
        publisher = publisher_;
        environment = environment_;
        issuerId = issuerId_;
        environmentHash = keccak256(bytes(environment_));
        issuerIdHash = keccak256(bytes(issuerId_));
        domainSeparator = keccak256(abi.encode(DOMAIN_TYPEHASH, keccak256(bytes(domainName)), keccak256(bytes(domainVersion)), domainChainId, domainSalt));
        emit PublisherRotated(address(0), publisher_, 0);
    }

    /// @notice Ancora a versão `version` do registro. Exige publicador autorizado e assinatura institucional.
    function publish(uint64 version, bytes32 manifestHash, uint64 issuedAt, uint64 expiresAt, bytes calldata signature) external {
        if (msg.sender != publisher) revert UnauthorizedPublisher(msg.sender);
        if (manifestHash == bytes32(0)) revert EmptyDigest();
        if (version == currentVersion) revert DuplicateVersion(version);
        if (version < currentVersion) revert RegressiveVersion(version, currentVersion);
        bytes32 structHash = keccak256(abi.encode(ANCHOR_TYPEHASH, environmentHash, issuerIdHash, version, manifestHash, issuedAt, expiresAt));
        if (_recover(_digest(structHash), signature) != institution) revert InvalidInstitutionSignature();
        bytes32 prev = currentDigest;
        records[version] = Record(manifestHash, issuedAt, expiresAt, uint64(block.number), uint64(block.timestamp));
        currentVersion = version;
        currentDigest = manifestHash;
        emit RegistryAnchored(version, manifestHash, prev, msg.sender, issuedAt, expiresAt);
    }

    /// @notice Troca (ou revoga, com address(0)) o publicador. Qualquer um pode enviar; vale a assinatura da instituição.
    function rotatePublisher(address newPublisher, uint64 nonce, bytes calldata signature) external {
        if (nonce != rotationNonce || newPublisher == institution) revert InvalidRotation();
        bytes32 structHash = keccak256(abi.encode(ROTATION_TYPEHASH, address(this), block.chainid, newPublisher, nonce));
        if (_recover(_digest(structHash), signature) != institution) revert InvalidInstitutionSignature();
        address previous = publisher;
        publisher = newPublisher;
        rotationNonce = nonce + 1;
        emit PublisherRotated(previous, newPublisher, nonce);
    }

    function recordOf(uint64 version) external view returns (Record memory) {
        return records[version];
    }

    function _digest(bytes32 structHash) private view returns (bytes32) {
        return keccak256(abi.encodePacked("\x19\x01", domainSeparator, structHash));
    }

    /// @dev ECDSA mínimo: 65 bytes, s na metade inferior (sem maleabilidade), v ∈ {27, 28}, signatário ≠ 0.
    function _recover(bytes32 digest, bytes calldata sig) private pure returns (address signer) {
        if (sig.length != 65) revert InvalidInstitutionSignature();
        bytes32 r = bytes32(sig[0:32]);
        bytes32 s = bytes32(sig[32:64]);
        uint8 v = uint8(sig[64]);
        if (uint256(s) > HALF_N || (v != 27 && v != 28)) revert InvalidInstitutionSignature();
        signer = ecrecover(digest, v, r, s);
        if (signer == address(0)) revert InvalidInstitutionSignature();
    }
}
