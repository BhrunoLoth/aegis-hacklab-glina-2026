// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

/**
 * @title AegisReferenceToken (aBRL-REF) — token ERC-20 FICTÍCIO de referência do AEGIS.
 * @notice Código próprio, mínimo e auditável, usado SOMENTE no laboratório EVM local (e, mediante
 *         aprovação operacional, em rede de teste). Não representa ativo real.
 *         Comportamento intencionalmente igual ao do modelo semântico da EP-04A:
 *         - transfer/transferFrom revertem com saldo ou permissão insuficiente (estado preservado);
 *         - approve SUBSTITUI a permissão (não soma); approve(0) zera;
 *         - permissão igual a type(uint256).max é ilimitada e NÃO diminui com o uso;
 *         - destinatário e spender não podem ser o endereço zero.
 *         Sem taxas, bloqueios, hooks, mint posterior ou atualização.
 */
contract AegisReferenceToken {
    string public constant name = "AEGIS Reference Token (ficticio)";
    string public constant symbol = "aBRL-REF";
    uint8 public constant decimals = 6;

    uint256 public immutable totalSupply;
    mapping(address account => uint256) public balanceOf;
    mapping(address owner => mapping(address spender => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    error InsufficientBalance(address from, uint256 balance, uint256 needed);
    error InsufficientAllowance(address owner, address spender, uint256 allowance, uint256 needed);
    error ZeroAddress();

    constructor(address holder, uint256 supply) {
        if (holder == address(0)) revert ZeroAddress();
        totalSupply = supply;
        balanceOf[holder] = supply;
        emit Transfer(address(0), holder, supply);
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _move(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        if (spender == address(0)) revert ZeroAddress();
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 current = allowance[from][msg.sender];
        if (current < value) revert InsufficientAllowance(from, msg.sender, current, value);
        if (current != type(uint256).max) {
            unchecked {
                allowance[from][msg.sender] = current - value;
            }
        }
        _move(from, to, value);
        return true;
    }

    function _move(address from, address to, uint256 value) private {
        if (to == address(0)) revert ZeroAddress();
        uint256 bal = balanceOf[from];
        if (bal < value) revert InsufficientBalance(from, bal, value);
        unchecked {
            balanceOf[from] = bal - value;
        }
        balanceOf[to] += value;
        emit Transfer(from, to, value);
    }
}
