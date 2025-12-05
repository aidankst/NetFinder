"""
Generic async command runner utility.
Provides a reusable interface for executing external commands.
"""

import asyncio
from dataclasses import dataclass
from typing import Optional
from app.core.exceptions import CommandExecutionException
from app.core.logging import get_logger

logger = get_logger(__name__)


@dataclass
class CommandResult:
    """Result of a command execution."""
    return_code: int
    stdout: str
    stderr: str
    command: str
    timed_out: bool = False
    
    @property
    def success(self) -> bool:
        """Check if command succeeded."""
        return self.return_code == 0 and not self.timed_out


class CommandRunner:
    """
    Generic async command runner.
    
    Provides a reusable utility for running external commands
    with timeout support and structured results.
    """
    
    def __init__(self, default_timeout: int = 300):
        """
        Initialize command runner.
        
        Args:
            default_timeout: Default timeout in seconds
        """
        self.default_timeout = default_timeout
    
    async def run(
        self,
        command: list[str],
        timeout: Optional[int] = None,
        cwd: Optional[str] = None,
        env: Optional[dict[str, str]] = None,
        raise_on_error: bool = False
    ) -> CommandResult:
        """
        Run a command asynchronously.
        
        Args:
            command: Command and arguments as a list
            timeout: Timeout in seconds (uses default if None)
            cwd: Working directory
            env: Environment variables
            raise_on_error: Raise exception on non-zero return code
            
        Returns:
            CommandResult with stdout, stderr, and return code
            
        Raises:
            CommandExecutionException: If raise_on_error and command fails
        """
        cmd_str = " ".join(command)
        timeout = timeout or self.default_timeout
        
        logger.debug(f"Running command: {cmd_str}")
        
        try:
            process = await asyncio.create_subprocess_exec(
                *command,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                cwd=cwd,
                env=env
            )
            
            try:
                stdout, stderr = await asyncio.wait_for(
                    process.communicate(),
                    timeout=timeout
                )
                
                result = CommandResult(
                    return_code=process.returncode or 0,
                    stdout=stdout.decode("utf-8", errors="replace"),
                    stderr=stderr.decode("utf-8", errors="replace"),
                    command=cmd_str,
                    timed_out=False
                )
                
            except asyncio.TimeoutError:
                process.kill()
                await process.wait()
                
                result = CommandResult(
                    return_code=-1,
                    stdout="",
                    stderr=f"Command timed out after {timeout} seconds",
                    command=cmd_str,
                    timed_out=True
                )
                logger.warning(f"Command timed out: {cmd_str}")
            
            if raise_on_error and not result.success:
                raise CommandExecutionException(
                    command=cmd_str,
                    return_code=result.return_code,
                    stderr=result.stderr
                )
            
            logger.debug(f"Command completed with code {result.return_code}")
            return result
            
        except FileNotFoundError:
            error_msg = f"Command not found: {command[0]}"
            logger.error(error_msg)
            
            if raise_on_error:
                raise CommandExecutionException(
                    command=cmd_str,
                    return_code=-1,
                    stderr=error_msg
                )
            
            return CommandResult(
                return_code=-1,
                stdout="",
                stderr=error_msg,
                command=cmd_str
            )
    
    async def run_with_input(
        self,
        command: list[str],
        input_data: str,
        timeout: Optional[int] = None
    ) -> CommandResult:
        """
        Run a command with stdin input.
        
        Args:
            command: Command and arguments
            input_data: Data to send to stdin
            timeout: Timeout in seconds
            
        Returns:
            CommandResult
        """
        cmd_str = " ".join(command)
        timeout = timeout or self.default_timeout
        
        try:
            process = await asyncio.create_subprocess_exec(
                *command,
                stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            
            stdout, stderr = await asyncio.wait_for(
                process.communicate(input=input_data.encode()),
                timeout=timeout
            )
            
            return CommandResult(
                return_code=process.returncode or 0,
                stdout=stdout.decode("utf-8", errors="replace"),
                stderr=stderr.decode("utf-8", errors="replace"),
                command=cmd_str
            )
            
        except asyncio.TimeoutError:
            process.kill()
            return CommandResult(
                return_code=-1,
                stdout="",
                stderr=f"Command timed out after {timeout} seconds",
                command=cmd_str,
                timed_out=True
            )


# Singleton instance for convenience
command_runner = CommandRunner()
