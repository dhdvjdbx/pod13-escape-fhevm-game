import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedPod13Escape = await deploy("Pod13Escape", {
    from: deployer,
    log: true,
  });

  console.log(`Pod13Escape contract: `, deployedPod13Escape.address);
};
export default func;
func.id = "deploy_pod13Escape"; // id required to prevent reexecution
func.tags = ["Pod13Escape"];

